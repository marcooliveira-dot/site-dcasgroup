"""Build mapped city references from the supplied base list and official IBGE inputs.
Usage: python3 scripts/build-coverage-data.py MUNICIPIOS_JSON MALHAS_MUNICIPIOS_GEOJSON UF_GEOJSON
Coordinates represent municipalities, not unit addresses.
"""
from pathlib import Path
import csv,json,math,re,sys,unicodedata
root=Path(__file__).resolve().parent.parent
normalize=lambda s:re.sub('[^a-z0-9]','',unicodedata.normalize('NFD',s).encode('ascii','ignore').decode().lower())
municipios=json.load(open(sys.argv[1]));geometries=json.load(open(sys.argv[2]));country=json.load(open(sys.argv[3]))
lookup={}
for m in municipios:
 uf=(m.get('microrregiao') or {}).get('mesorregiao',{}).get('UF') or m['regiao-imediata']['regiao-intermediaria']['UF'];lookup[(normalize(m['nome']),uf['sigla'])]=(m,uf)
geometry={int(f['properties']['codarea']):f['geometry'] for f in geometries['features']}
def merc(p):return p[0],math.degrees(math.log(math.tan(math.pi/4+math.radians(p[1])/2)))
coords=[]
for f in country['features']:
 g=f['geometry'];polys=[g['coordinates']] if g['type']=='Polygon' else g['coordinates'];coords += [merc(p) for poly in polys for ring in poly for p in ring]
xmin,xmax=min(p[0] for p in coords),max(p[0] for p in coords);ymin,ymax=min(p[1] for p in coords),max(p[1] for p in coords);scale=min(620/(xmax-xmin),650/(ymax-ymin));ox=(720-(xmax-xmin)*scale)/2;oy=(730-(ymax-ymin)*scale)/2
def project(lon,lat):x,y=merc((lon,lat));return round(ox+(x-xmin)*scale,2),round(oy+(ymax-y)*scale,2)
def area(ring):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(ring,ring[1:]))/2

def center(g):
 polys=[g['coordinates']] if g['type']=='Polygon' else g['coordinates'];ring=max([p[0] for p in polys],key=lambda r:abs(area(r)))
 a=area(ring);cx=sum((p[0]+q[0])*(p[0]*q[1]-q[0]*p[1]) for p,q in zip(ring,ring[1:]))/(6*a);cy=sum((p[1]+q[1])*(p[0]*q[1]-q[0]*p[1]) for p,q in zip(ring,ring[1:]))/(6*a)
 def inside(x,y):
  crossings=0
  for p,q in zip(ring,ring[1:]):
   if (p[1]>y)!=(q[1]>y) and x<(q[0]-p[0])*(y-p[1])/(q[1]-p[1])+p[0]:crossings+=1
  return crossings%2==1
 if not inside(cx,cy):
  cy=(min(p[1] for p in ring)+max(p[1] for p in ring))/2;xs=sorted(p[0]+(cy-p[1])*(q[0]-p[0])/(q[1]-p[1]) for p,q in zip(ring,ring[1:]) if (p[1]>cy)!=(q[1]>cy));pairs=list(zip(xs[::2],xs[1::2]));pair=max(pairs,key=lambda pair:pair[1]-pair[0]);cx=sum(pair)/2
 return round(cx,6),round(cy,6)
records=list(csv.DictReader(open(root/'data/operations-bases.tsv'),delimiter='\t'));bases=[];cities={}
for i,record in enumerate(records,1):
 if record['originalName'] in ['FA FERNÃO DIAS 29','SUPERGASBRAS - ALTO TIETE']:record['uf']='SP'
 name=record['originalName'];display='FRANGO ASSADO '+name[3:] if name.startswith('FA ') else name
 b={'id':f'base-{i:03}','name':display,'originalName':name,'group':record['group'],'uf':record['uf'],'cityId':None,'locationStatus':'pending'}
 if record['city']:
  found=lookup.get((normalize(record['city']),record['uf']))
  if not found:raise ValueError('Município não encontrado no IBGE: '+str(record))
  m,uf=found;cityId=str(m['id']);b.update(cityId=cityId,city=m['nome'],uf=uf['sigla'],locationStatus='municipality')
  if cityId not in cities:
   lon,lat=center(geometry[m['id']]);x,y=project(lon,lat);cities[cityId]={'id':cityId,'name':m['nome'],'uf':uf['sigla'],'region':uf['regiao']['nome'],'lat':lat,'lon':lon,'mapX':x,'mapY':y,'baseIds':[],'coordinateType':'municipality-reference'}
  cities[cityId]['baseIds'].append(b['id'])
 bases.append(b)
old=json.loads((root/'public/assets/coverage-locations.json').read_text());states=old['states']
for s in states:
 s['baseIds']=[b['id'] for b in bases if b['uf']==s['uf']];s['cityIds']=[c['id'] for c in cities.values() if c['uf']==s['uf']];s['detail']=f"{len(s['baseIds'])} bases informadas em {len(s['cityIds'])} municípios identificados." if s['baseIds'] else 'Não há unidades detalhadas nesta lista para este estado.'
states=[s for s in states if s['baseIds']]
data={'states':states,'cities':sorted(cities.values(),key=lambda c:(normalize(c['name']),c['uf'])),'bases':bases,'source':'Lista de 90 bases fornecida pela DCAS; FA = Frango Assado.','coordinateNote':'Referências aproximadas de municípios na malha IBGE; não são endereços das unidades.','geography':'IBGE: municípios e malhas v3 simplificadas','pendingIds':[b['id'] for b in bases if not b['cityId']]}
(root/'public/assets/coverage-locations.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
(root/'data/operations-bases.json').write_text(json.dumps(bases,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'bases':len(bases),'cities':len(cities),'mapped':sum(bool(b['cityId']) for b in bases),'pending':len(data['pendingIds']),'statesWithBases':sorted({c['uf'] for c in cities.values()})}))
