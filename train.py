"""Offline analysis of SmartDorm CSV. No synthetic fallback."""
import csv, sys, joblib
from datetime import date
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.metrics import mean_absolute_error, balanced_accuracy_score

with open(sys.argv[1] if len(sys.argv)>1 else 'stays.csv',encoding='utf-8-sig') as f:
    rows=list(csv.DictReader(f))
day=date.fromisoformat
for admission in (True,False):
    name='admission' if admission else 'completed_stay_days'
    data=[]
    for r in rows:
        if admission and r['status']=='pending': continue
        if not admission and not r['departure']: continue
        start=day(r['applied'] if admission else r['arrival'])
        end=day(r['decision'] if admission else r['departure'])
        label=int(r['status']!='rejected') if admission else (end-start).days
        data.append((start,end,[int(r['course']),start.month],label))
    data.sort()
    if len(data)<50:
        print(name,'Not enough records:',len(data))
        continue
    cutoff=data[int(len(data)*.8)][0]
    train=[a for a in data if a[1]<cutoff]
    test=[a for a in data if a[0]>=cutoff]
    if len(train)<30 or len(test)<10 or any(len(set(a[3] for a in part))<2 for part in (train,test)):
        print(name,'Need more dates and varied outcomes')
        continue
    model=(RandomForestClassifier if admission else RandomForestRegressor)(random_state=42,min_samples_leaf=5)
    model.fit([a[2] for a in train],[a[3] for a in train])
    pred=model.predict([a[2] for a in test])
    metric=balanced_accuracy_score if admission else mean_absolute_error
    print(name,len(train),len(test),metric.__name__,metric([a[3] for a in test],pred))
    joblib.dump(model,name+'.joblib')
