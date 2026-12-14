#pragma once
#include <algorithm>
#include <vector>
#include <random>
#include <array>
using namespace std;
using Grid=vector<unsigned char>;
// Low two bits: building, human, zombie. Higher bits: remaining shield rounds.
const int radiusOf[]={0,3,4,7}, cost[]={0,10,20,40};
Grid city(int n){
    Grid a(n*n);
    mt19937 rng(2026);
    for(int i=0;i<n*n;i+=n) for(int x=0;x<n/2;x++){
        bool open=rng()%10!=0;
        a[i+x]=open; a[i+n-1-x]=2*open;
    }
    return a;
}
// Two simultaneous commands [skill,x,y] in global coordinates.
void cast(unsigned char* a,int n,int start,int rows,const int* m){
    for(int y=start;y<start+rows;y++) for(int x=0;x<n;x++){
        auto &v=a[(y-start)*n+x];
        if(!v||v>3) continue;
        int change=0;
        for(int s=1;s<=2;s++){
            const int* p=m+3*(s-1);
            int k=p[0],dx=x-p[1],dy=y-p[2];
            if(!k||dx*dx+dy*dy>radiusOf[k]*radiusOf[k]) continue;
            if(k==2){if(v==s)v+=12;}
            else change^=s;
        }
        if(v<4&&(change==1||change==2))v=change;
    }
}
// Input and output have one ghost row on each side. End is exclusive.
void evolve(const Grid& a,Grid& b,int n,int begin,int end){
    for(int y=begin;y<end;y++)for(int x=0;x<n;x++){
        int i=y*n+x,v=a[i];
        if(!v||v>3){b[i]=v?v-4:0;continue;}
        int count=0;
        for(int dy=-1;dy<=1;dy++)
            for(int dx=max(-1,-x);dx<=min(1,n-1-x);dx++)
                count+=((a[i+dy*n+dx]&3)==3-v);
        b[i]=count>=5?3-v:v;
    }
}
