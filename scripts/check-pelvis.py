import struct,json,collections,sys
for f in sys.argv[1:]:
 b=open(f,'rb').read()
 jlen=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+jlen]);start=jlen+28
 def get(idx):
  a=j['accessors'][idx];v=j['bufferViews'][a['bufferView']];n={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']]
  return list(struct.iter_unpack('<'+str(n)+{5126:'f',5125:'I',5123:'H'}[a['componentType']],b[start+v.get('byteOffset',0):start+v.get('byteOffset',0)+v['byteLength']]))
 p=j['meshes'][0]['primitives'][0];m=j['materials'][p['material']]
 print(f,m['name'],m.get('alphaMode','OPAQUE'),m.get('doubleSided',False))
 V=get(p['attributes']['POSITION']);I=[x for x, in get(p['indices'])];h=max(v[1] for v in V)
 E=collections.Counter()
 for i in range(0,len(I),3):
  v=[tuple(round(x/h,5) for x in V[k]) for k in I[i:i+3]]
  for a,c in zip(v,v[1:]+v[:1]):E[tuple(sorted([a,c]))]+=1
 edges=[a for (a,c),n in E.items() if n==1 and .36<a[1]<.6 and abs(a[0])<.14]
 print(len(I)//3,'tris',sum(n==1 for n in E.values()),'open edges',len(edges),'pelvic',edges[:3])
 print('Materials',[(m['name'],m.get('alphaMode')) for m in j['materials']])
 if edges or m.get("alphaMode","OPAQUE")!="OPAQUE": raise SystemExit("Pelvis must be continuous and opaque in the base layers")
