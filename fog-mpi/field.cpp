// MPI worker. Rank 0 reads one turn from the local Node process.
// Four fields per point, 300 x 180 city bins and 30 x 18 visible tiles.
#include <mpi.h>
#include <algorithm>
#include <array>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <vector>
#include <thread>
#include <chrono>
using namespace std;
struct Cell {float virus,drug,people,immune;};
static_assert(sizeof(Cell)==4*sizeof(float));
constexpr int X=300,Y=180;
float sat(float x){return clamp(x,0.f,1.f);}
int main(int argc,char** argv){
 MPI_Init(&argc,&argv);
 int id,p;
 MPI_Comm_rank(MPI_COMM_WORLD,&id);MPI_Comm_size(MPI_COMM_WORLD,&p);
 int scale=argc>1?atoi(argv[1]):64,steps=argc>2?atoi(argv[2]):10;
 int w=30*scale,h=18*scale;
 if((scale!=16&&scale!=32&&scale!=64)||Y%p||h%p||steps<1||steps>40){
  if(!id)cerr<<"Use 1,2,4 ranks; scale 16/32/64 and 1..40 steps\n";
  MPI_Finalize();return 1;
 }
 const int rows=h/p,bins=Y/p,pitch=w+2;
 vector<Cell> a((rows+2)*pitch),b(a.size()),input(540),src(X*bins),city(X*bins),whole(X*Y);
 vector<int> xb(X+1),yb(bins+1);
 for(int x=0;x<=X;x++)xb[x]=x*w/X;
 for(int y=0;y<=bins;y++)yb[y]=y*rows/bins;
 int up=id?id-1:MPI_PROC_NULL,down=id+1<p?id+1:MPI_PROC_NULL;
 if(!id)cout<<"READY "<<p<<endl;
 for(;;){
  int cmd[4]{}; // day, night, wind (-1/+1 horizontal, -2/+2 vertical), overlap
  if(!id){
   for(int& k:cmd)cin>>k;
   if(cin&&cmd[0])for(auto& s:input)cin>>s.virus>>s.drug>>s.people>>s.immune;
   if(!cin)cmd[0]=0;
  }
  // 真人思考时避免其余进程在阻塞广播里持续占用处理器。
  MPI_Request gate;
  MPI_Ibarrier(MPI_COMM_WORLD,&gate);
  int arrived=0;
  while(!arrived){
   MPI_Test(&gate,&arrived,MPI_STATUS_IGNORE);
   if(!arrived)this_thread::sleep_for(chrono::milliseconds(2));
  }
  MPI_Bcast(cmd,4,MPI_INT,0,MPI_COMM_WORLD);
  if(!cmd[0])break;
  if(!id)for(int y=0;y<Y;y++)for(int x=0;x<X;x++)
   whole[y*X+x]=input[(y/10)*30+x/10];
  MPI_Scatter(whole.data(),X*bins*sizeof(Cell),MPI_BYTE,src.data(),X*bins*sizeof(Cell),MPI_BYTE,0,MPI_COMM_WORLD);
  MPI_Barrier(MPI_COMM_WORLD);
  double start=MPI_Wtime(),wait=0,post=0,compute=0;
  for(int j=0;j<bins;j++)for(int i=0;i<X;i++){
   auto s=src[j*X+i];
   for(int y=yb[j]+1;y<=yb[j+1];y++)for(int x=xb[i]+1;x<=xb[i+1];x++){
    Cell& v=a[y*pitch+x];
    if(cmd[0]==1)v={};
    float dx=((x-1)%scale+.5f)/scale-.5f,dy=(((y-1+id*rows)%scale)+.5f)/scale-.5f;
    float fall=max(.1f,1.3f-2.f*(dx*dx+dy*dy));
    v.virus=sat(v.virus*.89f+s.virus*fall);
    v.drug=sat(v.drug*.78f+s.drug*fall);
    v.people=sat(v.people*.76f+s.people*.24f);
    v.immune=sat(v.immune*.9f+s.immune*.15f);
   }
  }
  const int wind=abs(cmd[2])==1?cmd[2]:(cmd[2]/2)*pitch;
  const float growth=cmd[1]?.012f:.005f;
  auto update=[&](int lo,int hi){
   double ts=MPI_Wtime();
   for(int y=lo;y<=hi;y++){
    Cell* r=a.data()+y*pitch;
    r[0]=r[1];r[w+1]=r[w];
    for(int x=1;x<=w;x++){
     int k=y*pitch+x;
     Cell c=a[k],l=a[k-1],u=a[k-pitch],d=a[k+pitch],rt=a[k+1];
     float v=.37f*c.virus+.13f*(l.virus+rt.virus+u.virus+d.virus)+.11f*a[k-wind].virus;
     float m=.52f*c.drug+.12f*(l.drug+rt.drug+u.drug+d.drug);
     float pop=.96f*c.people+.01f*(l.people+rt.people+u.people+d.people);
     float imm=sat(.993f*c.immune+.018f*m);
     b[k]={sat(v+growth*v*(1-v)*pop-.036f*m-.009f*imm*v),m*.993f,
           sat(pop-.006f*pop*v*(1-imm)),imm};
    }
   }
   compute+=MPI_Wtime()-ts;
  };
  for(int step=0;step<steps;step++){
   auto row=[&](int y){return a.data()+y*pitch+1;};
   if(!id)copy_n(row(1),w,row(0));
   if(id==p-1)copy_n(row(rows),w,row(rows+1));
   MPI_Request req[4];double t=MPI_Wtime();
   MPI_Irecv(row(0),w*sizeof(Cell),MPI_BYTE,up,1,MPI_COMM_WORLD,req);
   MPI_Irecv(row(rows+1),w*sizeof(Cell),MPI_BYTE,down,0,MPI_COMM_WORLD,req+1);
   MPI_Isend(row(1),w*sizeof(Cell),MPI_BYTE,up,0,MPI_COMM_WORLD,req+2);
   MPI_Isend(row(rows),w*sizeof(Cell),MPI_BYTE,down,1,MPI_COMM_WORLD,req+3);
   post+=MPI_Wtime()-t;
   if(cmd[3])update(2,rows-1);
   t=MPI_Wtime();MPI_Waitall(4,req,MPI_STATUSES_IGNORE);wait+=MPI_Wtime()-t;
   if(!cmd[3])update(2,rows-1);
   update(1,1);update(rows,rows);a.swap(b);
  }
  double elapsed=MPI_Wtime()-start;
  int hot=0;double sum=0;
  for(int j=0;j<bins;j++)for(int i=0;i<X;i++){
   Cell t{};
   for(int y=yb[j]+1;y<=yb[j+1];y++)for(int x=xb[i]+1;x<=xb[i+1];x++){
    Cell c=a[y*pitch+x];t.virus+=c.virus;t.drug+=c.drug;t.people+=c.people;t.immune+=c.immune;
    hot+=c.virus>.5f;sum+=c.virus;
   }
   float f=1.f/((yb[j+1]-yb[j])*(xb[i+1]-xb[i]));
   city[j*X+i]={t.virus*f,t.drug*f,t.people*f,t.immune*f};
  }
  double total;int danger;
  MPI_Reduce(&sum,&total,1,MPI_DOUBLE,MPI_SUM,0,MPI_COMM_WORLD);
  MPI_Allreduce(&hot,&danger,1,MPI_INT,MPI_SUM,MPI_COMM_WORLD);
  double stats[]={1000*compute,1000*post,1000*wait,1000*elapsed};
  vector<double> metrics(4*p);
  MPI_Allgather(stats,4,MPI_DOUBLE,metrics.data(),4,MPI_DOUBLE,MPI_COMM_WORLD);
  MPI_Gather(city.data(),X*bins*sizeof(Cell),MPI_BYTE,whole.data(),X*bins*sizeof(Cell),MPI_BYTE,0,MPI_COMM_WORLD);
  if(!id){
   double slow=0;
   for(int r=0;r<p;r++)slow=max(slow,metrics[4*r+3]);
   cout<<setprecision(8)<<"{\"w\":"<<w<<",\"h\":"<<h<<",\"steps\":"<<steps
       <<",\"ranks\":"<<p<<",\"avg\":"<<total/(w*h)<<",\"hot\":"<<danger
       <<",\"mb\":"<<2.*(p-1)*w*sizeof(Cell)*steps/(slow*1000)
       <<",\"metrics\":[";
   for(int r=0;r<p;r++){if(r)cout<<',';cout<<'[';for(int i=0;i<4;i++)cout<<(i?",":"")<<metrics[4*r+i];cout<<']';}
   cout<<"],\"heat\":\"";
   for(auto t:whole)cout<<"0123456789abcdef"[clamp(int(t.virus*15+.5f),0,15)];
   cout<<"\",\"tiles\":[";
   for(int y=0;y<18;y++)for(int x=0;x<30;x++){
    Cell s{};
    for(int j=0;j<10;j++)for(int i=0;i<10;i++){
     auto t=whole[(y*10+j)*X+x*10+i];s.virus+=t.virus;s.drug+=t.drug;s.people+=t.people;s.immune+=t.immune;
    }
    if(y||x)cout<<',';
    cout<<'['<<s.virus*.01f<<','<<s.drug*.01f<<','<<s.people*.01f<<','<<s.immune*.01f<<']';
   }
   cout<<"]}"<<endl;
  }
 }
 MPI_Finalize();
}
