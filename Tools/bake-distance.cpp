// Offline, deterministic orthographic impostor baker. Run in .qa/distance.
// Components are in the machine's local frame. No Unreal or rendering device needed.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <string>
#include <vector>
#include <stdexcept>
using namespace std;
struct V {
    float x,y,z;
    V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
    V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
    V operator*(float s)const{return {x*s,y*s,z*s};}
    float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
    V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
    V unit()const{return *this*(1.f/sqrtf(max(1e-15f,dot(*this))));}
};
struct Vertex { V p,n; float u,v; };
struct Face {uint32_t a,b,c;};
struct Texel {uint8_t b,g,r,a;};
struct Atlas {
    vector<Texel> pix;
    int w,h;
    explicit Atlas(const string& file){
        ifstream f(file,ios::binary);f.exceptions(ios::badbit|ios::failbit);
        uint8_t header[18];f.read((char*)header,18);
        w=header[12]+256*header[13];h=header[14]+256*header[15];
        if(header[2]!=2 || (header[16]!=32&&header[16]!=24)||w<8||h<8)throw runtime_error("Unsupported TGA");
        f.seekg(18+header[0]);pix.resize(w*h);
        vector<char> bytes(w*h*(header[16]/8));f.read(bytes.data(),bytes.size());
        for(int y=0;y<h;y++)for(int x=0;x<w;x++){
            int off=((header[17]&32?y:h-1-y)*w+x)*(header[16]/8);
            pix[y*w+x]={(uint8_t)bytes[off],(uint8_t)bytes[off+1],(uint8_t)bytes[off+2],255};
        }
    }
    Texel sample(float u,float v)const{
        return pix[clamp(int(h*(v-floorf(v))),0,h-1)*w+clamp(int(w*(u-floorf(u))),0,w-1)];
    }
};
struct Assembly {
    vector<Vertex> vertices;
    vector<Face> faces;
    V center{};
    float size=0;
    void append(istream& row,const string& mesh){
        V pos,q,scale;float w;int finish;
        row>>pos.x>>pos.y>>pos.z>>q.x>>q.y>>q.z>>w>>scale.x>>scale.y>>scale.z>>finish;
        if(!row||min({abs(scale.x),abs(scale.y),abs(scale.z)})<.001f)throw runtime_error("Transform "+mesh);
        auto rotate=[=](V a){return a+q.cross(q.cross(a)+a*w)*2.f;};
        ifstream f("geometry/"+mesh+".bin",ios::binary);f.exceptions(ios::badbit|ios::failbit);
        uint32_t n,i;f.read((char*)&n,4);f.read((char*)&i,4);
        if(!i||i%3||i>20000000||n>20000000)throw runtime_error("Topology "+mesh);
        size_t first=vertices.size(),base=faces.size();
        vertices.resize(first+n);faces.resize(base+i/3);
        f.read((char*)&vertices[first],n*32ull);f.read((char*)&faces[base],i*4ull);
        for(size_t j=base;j<faces.size();++j){
            auto& t=faces[j];
            if(max({t.a,t.b,t.c})>=n)throw runtime_error("Index "+mesh);
            t.a+=uint32_t(first);t.b+=uint32_t(first);t.c+=uint32_t(first);
        }
        for(size_t j=first;j<vertices.size();++j){
            auto& v=vertices[j];
            v.p=pos+rotate({v.p.x*scale.x,v.p.y*scale.y,v.p.z*scale.z});
            v.n=rotate({v.n.x/scale.x,v.n.y/scale.y,v.n.z/scale.z}).unit();
            if(!finish){v.u=.4375f;v.v=.0625f;}
        }
    }
    void fit(){
        V lo=vertices.at(0).p,hi=lo;
        for(const auto& v:vertices){
            lo={min(lo.x,v.p.x),min(lo.y,v.p.y),min(lo.z,v.p.z)};
            hi={max(hi.x,v.p.x),max(hi.y,v.p.y),max(hi.z,v.p.z)};
        }
        center=(lo+hi)*.5f;
        for(const auto& v:vertices){auto r=v.p-center;size=max(size,r.dot(r));}
        size=sqrtf(size)*2.10f;
        if(!(size>20.f&&size<50000.f))throw runtime_error("Bad assembly bounds");
    }
};
constexpr int tile=64, width=16*tile, ss=2, dim=ss*tile;
constexpr float pi=3.141592653589793f;
struct Sample {float z=-1;V normal{};Texel color{};float paint=0;};
uint8_t byte01(float f){return uint8_t(clamp(int(f*255+.5f),0,255));}
int render(const Assembly& mesh,const Atlas& finish,int view,vector<Texel>& target){
    const int col=view%16,row=view/16;
    float a=col*(pi/8),b=(row<7?row-3:(col<8?4:-4))*(pi/8);
    V eye={cosf(b)*cosf(a),cosf(b)*sinf(a),sinf(b)},right={-sinf(a),cosf(a),0},down=right.cross(eye);
    vector<V> points;points.reserve(mesh.vertices.size());
    for(const auto& v:mesh.vertices){
        V r=(v.p-mesh.center)*(1.f/mesh.size);
        points.push_back({dim*(.5f+right.dot(r))-.5f,dim*(.5f+down.dot(r))-.5f,eye.dot(r)});
    }
    vector<Sample> samples(dim*dim);
    for(auto tri:mesh.faces){
        V p=points[tri.a],q=points[tri.b],r=points[tri.c];
        int x0=int(ceilf(min({p.x,q.x,r.x}))),x1=int(floorf(max({p.x,q.x,r.x})));
        int y0=int(ceilf(min({p.y,q.y,r.y}))),y1=int(floorf(max({p.y,q.y,r.y})));
        if(x0>x1||y0>y1)continue;
        V e=q-p,f=r-p;
        float det=e.x*f.y-f.x*e.y;
        if(abs(det)<1e-9f)continue;
        float inv=1.f/det;
        for(int y=y0;y<=y1;++y)for(int x=x0;x<=x1;++x){
            float j=((x-p.x)*f.y-(y-p.y)*f.x)*inv,k=((y-p.y)*e.x-(x-p.x)*e.y)*inv,i=1.f-j-k;
            if(min({i,j,k})<-.00001f)continue;
            float z=p.z+e.z*j+f.z*k;
            auto& s=samples[y*dim+x];
            if(s.z>=z)continue;
            const auto &A=mesh.vertices[tri.a],&B=mesh.vertices[tri.b],&C=mesh.vertices[tri.c];
            float u=i*A.u+j*B.u+k*C.u,v=i*A.v+j*B.v+k*C.v;
            int cell=(int(floorf(u*8))&7)+8*(int(floorf(v*8))&7);
            V n=(A.n*i+B.n*j+C.n*k).unit();
            if(n.dot(eye)<0)n=n*(-1.f);
            s={z,{n.dot(right),n.dot(down),n.dot(eye)},finish.sample(u,v),cell==6?1.f:cell==8?-1.f:0.f};
        }
    }
    int coverage=0;
    for(int y=0;y<tile;y++)for(int x=0;x<tile;x++){
        V color{},normal{};float paint=0,z=0;int count=0;
        for(int j=0;j<ss;j++)for(int i=0;i<ss;i++){
            const auto& s=samples[(ss*y+j)*dim+ss*x+i];
            if(s.z<-.5f)continue;
            color=color+V{float(s.color.r),float(s.color.g),float(s.color.b)};
            normal=normal+s.normal;z+=s.z;paint+=s.paint;count++;
        }
        if(!count)continue;
        coverage++;
        float inv=1.f/count;
        color=color*(inv/255.f);normal=normal.unit();
        const size_t off=(row*tile+y)*width+col*tile+x;
        target[off]={byte01(color.z),byte01(color.y),byte01(color.x),byte01(float(count)/(ss*ss))};
        target[off+width*width/2]={byte01(.5f+.5f*paint*inv),byte01(.5f+.5f*normal.y),
                                    byte01(.5f+.5f*normal.x),byte01(.5f+z*inv)};
    }
    // Extend color and depth into the transparent border without crossing view tiles.
    for(int y=1;y<tile-1;y++)for(int x=1;x<tile-1;x++){
        int i=(row*tile+y)*width+col*tile+x;
        if(target[i].a)continue;
        for(int step:{1,-1,width,-width,width+1,width-1,-width+1,-width-1})if(target[i+step].a){
            target[i]=target[i+step];target[i].a=0;
            target[i+width*width/2]=target[i+step+width*width/2];break;
        }
    }
    return coverage;
}
int main(){
    try{
        Atlas finish("Early.tga");
        ifstream input("assembly.txt");ofstream report("baked.txt");
        report.exceptions(ios::badbit|ios::failbit);report.precision(9);
        string key,mesh;int parts=0,total=0;
        while(input>>key>>parts){
            Assembly machine;
            for(int i=0;i<parts;++i){input>>mesh;machine.append(input,mesh);}
            machine.fit();
            vector<Texel> result(width*width);
            array<int,128> coverage{};
            #pragma omp parallel for num_threads(4) schedule(dynamic)
            for(int v=0;v<128;v++)coverage[v]=render(machine,finish,v,result);
            int minimum=*min_element(coverage.begin(),coverage.end());
            if(minimum<4)throw runtime_error("Empty view "+key);
            ofstream f("T_FI_Distance_"+key+".tga",ios::binary);f.exceptions(ios::badbit|ios::failbit);
            uint8_t header[18]={0,0,2,0,0,0,0,0,0,0,0,0,0,4,0,4,32,40};
            f.write((char*)header,18);f.write((char*)result.data(),result.size()*4);
            V c=machine.center;
            report<<key<<" "<<parts<<" "<<machine.faces.size()<<" "<<c.x<<" "<<c.y<<" "<<c.z<<" "<<machine.size<<" "<<minimum<<endl;
            ++total;
        }
        return total==80?0:2;
    }catch(const exception& e){cerr<<e.what()<<endl;return 1;}
}
