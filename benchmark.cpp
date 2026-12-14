#include "city.hpp"
#include <mpi.h>
#include <iostream>
#include <iomanip>
#include <cstdlib>
using namespace std;
int main(int argc,char** argv){
    MPI_Init(&argc,&argv);
    int id,p;
    MPI_Comm_rank(MPI_COMM_WORLD,&id);
    MPI_Comm_size(MPI_COMM_WORLD,&p);
    int n=argc>1?atoi(argv[1]):1024,steps=argc>2?atoi(argv[2]):100;
    if(n<16||n>8192||n%2||n%p||n/p<2||steps<1||steps>10000){
        if(!id)cerr<<"Use even N (16..8192), divisible by ranks, >=2 rows/rank, steps 1..10000\n";
        MPI_Finalize();return 1;
    }
    int h=n/p,up=id?id-1:MPI_PROC_NULL,down=id+1<p?id+1:MPI_PROC_NULL;
    Grid init,ref,out,a((h+2)*n),b(a.size());
    vector<array<int,6>> moves(steps);
    mt19937 rng(42);
    for(auto &m:moves)for(int j:{0,3}){
        m[j]=1;m[j+1]=rng()%n;m[j+2]=rng()%n;
    }
    double serial=0;
    if(!id){
        init=city(n);out.resize(n*n);
        Grid x((n+2)*n),y(x.size());
        copy(init.begin(),init.end(),x.begin()+n);
        serial=MPI_Wtime();
        for(auto &m:moves){
            cast(x.data()+n,n,0,n,m.data());
            evolve(x,y,n,1,n+1);x.swap(y);
        }
        serial=MPI_Wtime()-serial;
        ref.assign(x.begin()+n,x.end()-n);
        cout<<setprecision(9)<<"N,ranks,steps,mode,seconds,max_wait_s,effective_MB_s,correct\n"
            <<n<<","<<p<<","<<steps<<",serial,"<<serial<<",0,0,reference\n";
    }
    // Warm up both modes, then alternate order. Use median of five runs.
    double times[2][5]={},waits[2][5]={};
    int ok=1;
    for(int trial=-1;trial<5;trial++)for(int k=0;k<2;k++){
        int overlap=k^((trial+1)%2);
        MPI_Scatter(init.data(),n*h,MPI_UNSIGNED_CHAR,a.data()+n,n*h,MPI_UNSIGNED_CHAR,0,MPI_COMM_WORLD);
        MPI_Barrier(MPI_COMM_WORLD);
        double t=MPI_Wtime(),wait=0;
        for(auto &m:moves){
            cast(a.data()+n,n,id*h,h,m.data());
            MPI_Request req[4];
            auto row=[&](int r){return a.data()+r*n;};
            MPI_Irecv(row(0),n,MPI_UNSIGNED_CHAR,up,1,MPI_COMM_WORLD,req);
            MPI_Irecv(row(h+1),n,MPI_UNSIGNED_CHAR,down,0,MPI_COMM_WORLD,req+1);
            MPI_Isend(row(1),n,MPI_UNSIGNED_CHAR,up,0,MPI_COMM_WORLD,req+2);
            MPI_Isend(row(h),n,MPI_UNSIGNED_CHAR,down,1,MPI_COMM_WORLD,req+3);
            if(overlap)evolve(a,b,n,2,h);
            double w=MPI_Wtime();
            MPI_Waitall(4,req,MPI_STATUSES_IGNORE);
            wait+=MPI_Wtime()-w;
            if(!overlap)evolve(a,b,n,2,h);
            evolve(a,b,n,1,2);evolve(a,b,n,h,h+1);
            a.swap(b);
        }
        double local[]={MPI_Wtime()-t,wait},mx[2];
        MPI_Reduce(local,mx,2,MPI_DOUBLE,MPI_MAX,0,MPI_COMM_WORLD);
        MPI_Gather(a.data()+n,n*h,MPI_UNSIGNED_CHAR,out.data(),n*h,MPI_UNSIGNED_CHAR,0,MPI_COMM_WORLD);
        if(!id){
            ok&=(out==ref);
            if(trial>=0){times[overlap][trial]=mx[0];waits[overlap][trial]=mx[1];}
        }
    }
    if(!id){
        double bytesMB=2.0*(p-1)*n*steps/1e6;
        for(int k=0;k<2;k++){
            sort(times[k],times[k]+5);sort(waits[k],waits[k]+5);
            cout<<n<<","<<p<<","<<steps<<","<<(k?"overlap":"immediate")<<","<<times[k][2]<<","<<waits[k][2]<<","<<bytesMB/times[k][2]<<","<<ok<<"\n";
        }
        double x=times[0][2],y=times[1][2];
        cerr<<"speedup="<<x/y<<" saved_s="<<x-y<<" delta_MB_s="<<bytesMB*(1/y-1/x)<<"\n";
    }
    MPI_Finalize();return !ok;
}
