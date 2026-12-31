"""Read every captured view, check coverage/registration and shade an offline inspection sheet."""
from pathlib import Path
import struct
import zlib
import json
import math
import sys

root=Path(__file__).resolve().parents[1]
work=root/'.qa/distance'
records=[s.split() for s in (work/'baked.txt').read_text().splitlines()]
assert len(records)==80 and {r[0] for r in records}=={r['id'] for r in json.loads((root/'Developer/catwalk-routes.json').read_text())}
def chunk(tag,data):
    return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data))
def png(path,w,h,rows):
    assert len(rows)==h and all(len(r)==w*3 for r in rows)
    out=chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))
    out+=chunk(b'IDAT',zlib.compress(b''.join(b'\x00'+r for r in rows)))+chunk(b'IEND',b'')
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+out)
def shade(data,view,scale,paint):
    rows=[]
    for y in range(64):
        line=bytearray()
        for x in range(64):
            i=18+4*((view//16*64+y)*1024+view%16*64+x)
            b,g,r,a=data[i:i+4]
            mask,ny,nx,d=data[i+2097152:i+2097156]
            nx=nx/127.5-1;ny=ny/127.5-1
            light=math.sqrt(max(.21,.47+.52*max(0,-.32*nx-.68*ny+.65*math.sqrt(max(0,1-nx*nx-ny*ny)))))
            if paint and abs(mask-128)>96:
                r,g,b=(62,150,255) if mask>128 else (245,202,50)
            line.extend(bytes(int(v*light) for v in (r,g,b)) * scale if a>=80 else bytes((47,56,70))*scale)
        rows.extend([bytes(line)]*scale)
    return rows
views=[int(v) for v in sys.argv[1:]] or [70]
cols=10 if len(views)==1 else 5
scale=2 if len(views)==1 else 1
rows=[]
count=0
for index,(key,parts,tris,x,y,z,size,minimum) in enumerate(records):
    data=(work/('T_FI_Distance_'+key+'.tga')).read_bytes()
    assert len(data)==4194322 and data[17]==40 and float(size)>100 and int(minimum)>3
    alpha=data[21:2097170:4]
    for view in range(128):
        start=65536*(view//16)+64*(view%16)
        samples=[alpha[start+j*1024:start+j*1024+64] for j in range(64)]
        assert max(map(max,samples))>=128 and not any(samples[0]+samples[-1]),(key,view)
        assert not any(s[0] or s[-1] for s in samples),(key,view)
        count+=1
    if not index%cols:
        line=[bytearray() for _ in range(64*scale)]
        rows.extend(line)
    for i,v in enumerate(views):
        for row,pixels in zip(line,shade(data,v,scale,i==len(views)-1 and i>1)):
            row.extend(pixels)
png(work/'sheet.png',cols*64*scale*len(views),len(rows),rows)
print(len(records),'machines',count,'nonempty framed projections')
