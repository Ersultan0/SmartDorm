from flask import Flask, request, session, redirect, render_template, abort, flash, Response, g
from werkzeug.security import generate_password_hash, check_password_hash
import sqlite3, secrets, os, csv, io, getpass
from datetime import datetime, date, timezone, timedelta
from pathlib import Path

app=Flask(__name__)
root=Path(os.getenv('DATA_DIR',app.instance_path))
root.mkdir(exist_ok=True,parents=True)
key=root/'secret'
if not key.exists():
    key.write_bytes(secrets.token_bytes(32))
app.config.update(SECRET_KEY=key.read_bytes(),SESSION_COOKIE_SAMESITE='Lax',
    SESSION_COOKIE_SECURE=os.getenv('HTTPS')=='1',MAX_CONTENT_LENGTH=65536,
    PERMANENT_SESSION_LIFETIME=timedelta(hours=8))
def today():
    return datetime.now(timezone(timedelta(hours=5))).date()

def db():
    if 'db' not in g:
        g.db=sqlite3.connect(root/'housing.db',timeout=10)
        g.db.row_factory=sqlite3.Row
        g.db.execute('PRAGMA foreign_keys=ON')
    return g.db

@app.teardown_appcontext
def close(error):
    if 'db' in g: g.db.close()

with app.app_context():
    db().executescript("""
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,login TEXT UNIQUE,pw TEXT,admin INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS beds(code TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS cases(id INTEGER PRIMARY KEY,uid INTEGER REFERENCES users(id),course INTEGER,
    applied TEXT,status TEXT DEFAULT 'pending',decision TEXT,bed TEXT REFERENCES beds(code),arrival TEXT,departure TEXT);
    CREATE UNIQUE INDEX IF NOT EXISTS busy ON cases(bed) WHERE status IN ('approved','living');
    CREATE UNIQUE INDEX IF NOT EXISTS active ON cases(uid) WHERE status IN ('pending','approved','living');
    """)
q=lambda sql,*args: db().execute(sql,args)
def field(k):
    return request.form.get(k,'').strip()

@app.before_request
def auth():
    if request.method=='POST' and (not session.get('csrf') or field('csrf')!=session['csrf']): abort(403)
    session.setdefault('csrf',secrets.token_hex(24))
    g.user=q('SELECT * FROM users WHERE id=?',session.get('uid')).fetchone()

@app.after_request
def protect(r):
    r.headers['Cache-Control']='no-store'
    r.headers['X-Frame-Options']='DENY'
    return r

@app.route('/',methods=['GET','POST'])
def home():
    u=g.user
    if request.method=='POST':
        act=field('act')
        try:
            with db():
                db().execute('BEGIN IMMEDIATE')
                if act=='logout':
                    session.clear()
                    return redirect('/')
                if not u:
                    login=field('login').lower()
                    pw=request.form.get('pw','')
                    if act=='register':
                        if login=='admin': raise ValueError('Бұл логин бос емес.')
                        if not 3<=len(login)<=50 or len(pw)<10: raise ValueError('Логин 3–50 таңба, құпиясөз кемінде 10 таңба болуы керек.')
                        q('INSERT INTO users(login,pw) VALUES(?,?)',login,generate_password_hash(pw))
                    row=q('SELECT * FROM users WHERE login=?',login).fetchone()
                    if not row or not check_password_hash(row['pw'],pw): raise ValueError('Логин немесе құпиясөз қате.')
                    session.clear()
                    session.permanent=True
                    session['uid']=row['id']
                elif not u['admin'] and act=='apply' and field('course') in list('123456'):
                    q('INSERT INTO cases(uid,course,applied) VALUES(?,?,?)',u['id'],field('course'),today().isoformat())
                elif u['admin']:
                    bed=field('bed').upper()
                    if act=='bed':
                        if not 1<=len(bed)<=32: raise ValueError('Орын кодын енгізіңіз.')
                        q('INSERT INTO beds VALUES(?)',bed)
                    else:
                        i=field('id')
                        row=q('SELECT * FROM cases WHERE id=?',i).fetchone()
                        expected={'approved':'pending','rejected':'pending','living':'approved','left':'living','cancelled':'approved'}
                        if not row or act not in expected or row['status']!=expected[act]: abort(409)
                        col={'approved':'decision','rejected':'decision','living':'arrival','left':'departure','cancelled':'decision'}[act]
                        d=field('day') or today().isoformat()
                        if not date.fromisoformat(row['arrival'] or row['decision'] or row['applied'])<=date.fromisoformat(d)<=today():
                            raise ValueError('Оқиға күнін тексеріңіз.')
                        if act=='approved':
                            if not bed or q('SELECT 1 FROM cases WHERE bed=? AND departure>?',bed,d).fetchone(): raise ValueError('Басқа орын таңдаңыз.')
                            q('UPDATE cases SET bed=? WHERE id=?',bed,i)
                        if act!='cancelled': q(f'UPDATE cases SET {col}=? WHERE id=?',d,i)
                        q('UPDATE cases SET status=? WHERE id=?',act,i)
                else: abort(403)
        except sqlite3.IntegrityError:
            flash('Логин, орын немесе белсенді өтініш қайталанды. Деректерді тексеріңіз.')
        except ValueError as e: flash(str(e))
        return redirect('/')
    if not u: return render_template('home.html')
    rows=q('SELECT cases.*,login FROM cases JOIN users ON users.id=uid WHERE ?=1 OR uid=? ORDER BY cases.id DESC',u['admin'],u['id']).fetchall()
    free=[b[0] for b in q("SELECT code FROM beds WHERE code NOT IN (SELECT bed FROM cases WHERE status IN ('approved','living')) ORDER BY code")]
    def days(r):
        return ((date.fromisoformat(r['departure']) if r['departure'] else today())-date.fromisoformat(r['arrival'])).days if r['arrival'] else None
    ended=[days(r) for r in rows if r['departure']]
    return render_template('home.html',rows=rows,free=free,days=days,today=today(),
        active=any(r['status'] in ('pending','approved','living') for r in rows),
        accepted=sum(r['bed'] is not None for r in rows),arrived=sum(bool(r['arrival']) for r in rows),
        avg=round(sum(ended)/len(ended),1) if ended else '—',n=len(ended))

@app.get('/data.csv')
def export():
    if not g.user or not g.user['admin']: abort(403)
    s=io.StringIO()
    w=csv.writer(s)
    w.writerow('course applied status decision arrival departure observed_until'.split())
    for r in q('SELECT course,applied,status,decision,arrival,departure FROM cases ORDER BY applied'):
        w.writerow([*r,today()])
    return Response(s.getvalue(),mimetype='text/csv',headers={'Content-Disposition':'attachment; filename=stays.csv'})

if __name__=='__main__':
    with app.app_context():
        if not q('SELECT 1 FROM users WHERE admin=1').fetchone():
            print('Алғашқы әкімші логині: admin')
            p=os.getenv('ADMIN_PASSWORD') or getpass.getpass('Admin password (10+ characters): ')
            if len(p)<10: raise SystemExit('Кемінде 10 таңба қажет.')
            with db(): q('INSERT INTO users(login,pw,admin) VALUES(?,?,1)','admin',generate_password_hash(p))
    from waitress import serve
    print('http://127.0.0.1:8080')
    serve(app,host=os.getenv('BIND','127.0.0.1'),port=int(os.getenv('PORT','8080')))
