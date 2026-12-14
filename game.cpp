#ifdef _WIN32
#define NOMINMAX
#include <winsock2.h>
#include <ws2tcpip.h>
#else
#include <unistd.h>
#include <arpa/inet.h>
#include <netdb.h>
#include <signal.h>
#define closesocket close
#endif
#ifdef USE_MPI
#include <mpi.h>
#endif
#include "city.hpp"
#include <iostream>
#include <fstream>
#include <sstream>
#include <chrono>
#include <cmath>
using namespace std;
constexpr int N=100;
int rankId=0,ranks=1,cmd[6]={},stats[3]={},changed=0;
Grid board;
void step(){
    int h=N/ranks,len=h*N;
    Grid a(len+2*N),b(a.size()),edges(2*N*ranks);
#ifdef USE_MPI
    MPI_Bcast(cmd,6,MPI_INT,0,MPI_COMM_WORLD);
    if(cmd[0]<0)return;
    MPI_Scatter(board.data(),len,MPI_UNSIGNED_CHAR,a.data()+N,len,MPI_UNSIGNED_CHAR,0,MPI_COMM_WORLD);
#else
    copy(board.begin(),board.end(),a.begin()+N);
#endif
    Grid old=a;
    cast(a.data()+N,N,rankId*h,h,cmd);
#ifdef USE_MPI
    Grid pair(2*N);
    copy_n(a.data()+N,N,pair.data());copy_n(a.data()+len,N,pair.data()+N);
    MPI_Allgather(pair.data(),2*N,MPI_UNSIGNED_CHAR,edges.data(),2*N,MPI_UNSIGNED_CHAR,MPI_COMM_WORLD);
    if(rankId)copy_n(edges.data()+(2*rankId-1)*N,N,a.data());
    if(rankId+1<ranks)copy_n(edges.data()+(2*rankId+2)*N,N,a.data()+len+N);
#endif
    evolve(a,b,N,1,h+1);
    int local[3]={},diff=0;
    for(int i=N;i<len+N;i++){
        int v=b[i]&3;
        local[0]+=v==1;
        if((old[i]&3)!=v){local[v]++;diff++;}
    }
#ifdef USE_MPI
    MPI_Reduce(local,stats,3,MPI_INT,MPI_SUM,0,MPI_COMM_WORLD);
    MPI_Allreduce(&diff,&changed,1,MPI_INT,MPI_SUM,MPI_COMM_WORLD);
    MPI_Gather(b.data()+N,len,MPI_UNSIGNED_CHAR,board.data(),len,MPI_UNSIGNED_CHAR,0,MPI_COMM_WORLD);
    MPI_Barrier(MPI_COMM_WORLD);
#else
    changed=diff;copy_n(local,3,stats);board.assign(b.begin()+N,b.end()-N);
#endif
}
using Clock=chrono::steady_clock;
Clock::time_point deadline;
int day=0,total=0,energy[2],last[6],match=0;
bool ready[2],bot=false;
string player[2],page;
vector<int> history;
mt19937 dice(random_device{}());
bool active(){return !player[1].empty()&&day<100;}
void reset(){
    match++;board=city(N);stats[0]=count(board.begin(),board.end(),1);total=stats[0]*2;
    history={stats[0]};day=changed=stats[1]=stats[2]=0;
    for(int i:{0,1}){energy[i]=30;ready[i]=false;player[i]="";}
    fill_n(last,6,0);fill_n(cmd,6,0);bot=false;
}
void startTurn(){
    deadline=Clock::now()+chrono::seconds(5);
    if(!bot)return;
    int k=energy[1]>=40?3:(dice()%3==0?1:0);
    int best=-1;
    for(int t=0;t<80;t++){
        int x=dice()%N,y=dice()%N,r=radiusOf[k],score=0;
        for(int i=max(0,y-r);i<=min(N-1,y+r);i++)
            for(int j=max(0,x-r);j<=min(N-1,x+r);j++)
                if((i-y)*(i-y)+(j-x)*(j-x)<=r*r)score+=board[i*N+j]==1;
        if(score>best){best=score;cmd[3]=k;cmd[4]=x;cmd[5]=y;}
    }
    ready[1]=true;
}
void tick(){
    if(!active()||(!(ready[0]&&ready[1])&&Clock::now()<deadline))return;
    step();day++;history.push_back(stats[0]);
    for(int i:{0,1}){
        energy[i]=min(60,energy[i]-cost[cmd[3*i]]+(day<100?10:0));ready[i]=false;
    }
    copy_n(cmd,6,last);fill_n(cmd,6,0);
    if(active())startTurn();
}
string handle(string request){
    tick();
    replace(request.begin(),request.end(),'/',' ');
    istringstream in(request);
    string op,key;in>>op>>key;
    if(op.empty())return page;
    if(key.size()!=32||key.find_first_not_of("0123456789abcdef")!=string::npos)return "{}";
    int s=key==player[0]?0:key==player[1]?1:-1;
    if(op=="join"&&s<0){
        string mode;in>>mode;
        if(player[0].empty()){
            player[s=0]=key;
            if(mode=="ai"){bot=true;player[1]="AI";startTurn();}
        }else if(player[1].empty()&&mode=="lan"){player[s=1]=key;startTurn();}
    }
    if(op=="reset"&&s==0){reset();s=-1;}
    int g,d,k,x,y;
    if(op=="play"&&s>=0&&active()&&!ready[s]&&(in>>g>>d>>k>>x>>y)
       &&g==match&&d==day&&k>=0&&k<=3&&cost[k]<=energy[s]&&x>=0&&x<N&&y>=0&&y<N){
        cmd[s*3]=k;cmd[s*3+1]=x;cmd[s*3+2]=y;ready[s]=true;tick();
    }
    ostringstream o;
    o<<"{\"s\":"<<s<<",\"g\":"<<match<<",\"day\":"<<day<<",\"slots\":"<<(!player[0].empty()+!player[1].empty())
     <<",\"bot\":"<<bot<<",\"ready\":"<<(s>=0&&ready[s])<<",\"energy\":["<<energy[0]<<","<<energy[1]
     <<"],\"ms\":"<<(active()?chrono::duration_cast<chrono::milliseconds>(deadline-Clock::now()).count():0)
     <<",\"total\":"<<total<<",\"blue\":"<<stats[0]<<",\"plus\":["<<stats[1]<<","<<stats[2]<<"],\"diff\":"<<changed
     <<",\"ranks\":"<<ranks<<",\"last\":[";
    for(int i=0;i<6;i++)o<<(i?",":"")<<last[i];
    o<<"],\"history\":[";
    for(int i=0;i<=day;i++)o<<(i?",":"")<<history[i];
    o<<"],\"map\":\"";
    for(auto v:board)o<<"0123456789abcdef"[v];
    return o.str()+"\"}";
}
int serve(int port){
    ifstream f("index.html");page.assign(istreambuf_iterator<char>(f),{});
    ifstream js("client.js");string code((istreambuf_iterator<char>(js)),{});auto at=page.find("<script src");if(at!=string::npos)page.replace(at,page.find("</script>",at)-at,"<script>"+code);
    if(page.empty()||code.empty()){cerr<<"Missing index.html\n";return 1;}
#ifdef _WIN32
    WSADATA w;WSAStartup(MAKEWORD(2,2),&w);
#else
    signal(SIGPIPE,SIG_IGN);
#endif
    auto server=socket(AF_INET,SOCK_STREAM,0);
    sockaddr_in addr{};addr.sin_family=AF_INET;addr.sin_port=htons(port);
    if(::bind(server,(sockaddr*)&addr,sizeof(addr))||listen(server,32)){cerr<<"Cannot listen on "<<port<<endl;return 1;}
    cout<<"Local http://127.0.0.1:"<<port<<endl;
    char name[256]={};gethostname(name,sizeof(name));
    if(auto host=gethostbyname(name))for(auto ptr=host->h_addr_list;*ptr;ptr++)
        cout<<"LAN http://"<<inet_ntoa(*(in_addr*)*ptr)<<":"<<port<<endl;
    reset();
    for(;;){
        tick();fd_set set;FD_ZERO(&set);FD_SET(server,&set);timeval tv{0,30000};
        if(select(int(server)+1,&set,nullptr,nullptr,&tv)<=0)continue;
        auto c=accept(server,nullptr,nullptr);
        if(c==decltype(c)(-1))continue;
#ifdef _WIN32
        DWORD timeout=350;
#else
        timeval timeout{0,350000};
#endif
        for(int opt:{SO_RCVTIMEO,SO_SNDTIMEO})setsockopt(c,SOL_SOCKET,opt,(char*)&timeout,sizeof(timeout));
        string req;char buf[2048];
        while(req.size()<8192&&req.find("\r\n\r\n")==string::npos){
            int n=recv(c,buf,sizeof(buf),0);if(n<=0)break;req.append(buf,n);
        }
        string method,url;istringstream(req)>>method>>url;
        if(!url.empty()){
            transform(req.begin(),req.end(),req.begin(),[](unsigned char c){return tolower(c);}); string body=url=="/"?page:(method=="POST"&&req.find("x-city: 1")!=string::npos?handle(url):"{}");
            string res="HTTP/1.1 200 OK\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Type: "+string(url=="/"?"text/html":"application/json")+"; charset=utf-8\r\nContent-Length: "+to_string(body.size())+"\r\n\r\n"+body;
            for(int pos=0;pos<int(res.size());){int n=send(c,res.data()+pos,int(res.size())-pos,0);if(n<=0)break;pos+=n;}
        }
        closesocket(c);
    }
}
int main(int argc,char** argv){
#ifdef USE_MPI
    MPI_Init(&argc,&argv);MPI_Comm_rank(MPI_COMM_WORLD,&rankId);MPI_Comm_size(MPI_COMM_WORLD,&ranks);
    if(N%ranks){if(!rankId)cerr<<"Ranks must divide 100\n";MPI_Finalize();return 1;}
    if(rankId){do{step();}while(cmd[0]>=0);MPI_Finalize();return 0;}
#endif
    int result=serve(argc>1?atoi(argv[1]):8787);
#ifdef USE_MPI
    cmd[0]=-1;step();MPI_Finalize();
#endif
    return result;
}


