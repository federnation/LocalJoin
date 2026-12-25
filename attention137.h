/* GPU attention for resident TRIA. CPU history is authoritative on replay.
   No device copy of a conversation survives the request. */

static unsigned tiles136;
static unsigned long long bytes136;
static unsigned hits130,checks130,reason130;
#ifdef _WIN32
_Static_assert(HEAD==128&&QHEADS==32&&KVHEADS==2&&SLOTS==4096&&B117==8,"attention layout");
static const char *shader130=
 "#pragma OPENCL EXTENSION cl_khr_fp64 : enable\n#pragma OPENCL FP_CONTRACT OFF\n"
 "__kernel void qk(__global double *key,__global double *q,__global double *s,uint base,uint start,uint n){"
 "uint j=get_global_id(0),i=get_global_id(1),t=i/32,h=i%32;"
 "if(j>start+t){s[i*n+j]=0;return;}"
 "uint k=(base+j)*256+(h/16)*128;double d=0;"
 "for(uint a=0;a<128;a++)d+=q[i*128+a]*key[k+a];s[i*n+j]=d;}"
 /* One group per causal row. Normalize in device memory. */
 "__kernel void weights136(__global double *s,uint start,uint n){"
 "uint i=get_group_id(0),lane=get_local_id(0),end=start+i/32+1;"
 "s+=i*n;__local double peak[128];double hi=-INFINITY;"
 "for(uint j=lane;j<end;j+=128){double z=s[j]/sqrt(128.0);s[j]=z;hi=fmax(hi,z);}"
 "peak[lane]=hi;barrier(CLK_LOCAL_MEM_FENCE);"
 "for(uint k=64;k;k>>=1){if(lane<k)peak[lane]=fmax(peak[lane],peak[lane+k]);barrier(CLK_LOCAL_MEM_FENCE);}"
 "for(uint j=lane;j<end;j+=128){double z=s[j];s[j]=isfinite(z)?exp(z-peak[0]):(double)NAN;}}"
 "__kernel void av(__global double *val,__global double *y,__global double *s,uint base,uint start,uint n){"
 "uint a=get_global_id(0),i=get_global_id(1),t=i/32,h=i%32;"
 "uint k=base*256+(h/16)*128+a;double d=0;"
 "double total=0;for(uint j=0;j<=start+t;j++){double w=s[i*n+j];total+=w;d+=w*val[k+j*256];}y[i*128+a]=total>=1?d/total:(double)NAN;}";
static Obj126 prog130,kern130[3],mem130[4];
static unsigned synced130[6];
static size_t sizes130[]={6ull*SLOTS*KDIM*8,6ull*SLOTS*KDIM*8,B117*QDIM*8,B117*QHEADS*SLOTS*8};
typedef struct {
 double q[B117][QDIM],y[B117][QDIM];
} Tile130;
static Tile130 *tile130;
static void release130(void){
 static const unsigned char zero[1024*1024]={0};
 int ok=1;
 for(unsigned i=0;i<4;i++)if(mem130[i]){
  for(size_t j=0;j<sizes130[i];j+=sizeof zero){
   size_t n=sizes130[i]-j;
   if(clEnqueueWriteBuffer(queue126,mem130[i],1,j,n<sizeof zero?n:sizeof zero,zero,0,NULL,NULL)){ok=0;break;}
  }
  clReleaseMemObject(mem130[i]);mem130[i]=NULL;
 }
 for(unsigned i=0;i<3;i++)if(kern130[i]){clReleaseKernel(kern130[i]);kern130[i]=NULL;}
 if(prog130){clReleaseProgram(prog130);prog130=NULL;}
 if(tile130){SecureZeroMemory(tile130,sizeof *tile130);free(tile130);tile130=NULL;}
 memset(synced130,0,sizeof synced130);
 if(!ok)exit(5);
}
static int open130(void){
 REQUIRE(queue126&&room126(device126,1024+106));
 int err=0;
 tile130=calloc(1,sizeof *tile130);REQUIRE(tile130);
 prog130=clCreateProgramWithSource(ctx126,1,&shader130,NULL,&err);REQUIRE(prog130&&!err);
 REQUIRE(!clBuildProgram(prog130,1,&device126,"-cl-std=CL1.2",NULL,NULL));
 for(unsigned i=0;i<4;i++){mem130[i]=clCreateBuffer(ctx126,1,sizes130[i],NULL,&err);REQUIRE(mem130[i]&&!err);}
 for(unsigned i=0;i<2;i++){
  kern130[i]=clCreateKernel(prog130,i?"av":"qk",&err);REQUIRE(kern130[i]&&!err);
  for(unsigned j=0;j<3;j++)REQUIRE(!clSetKernelArg(kern130[i],j,sizeof(Obj126),mem130+(j?j+1:i)));
 }
 kern130[2]=clCreateKernel(prog130,"weights136",&err);REQUIRE(kern130[2]&&!err);
 return !clSetKernelArg(kern130[2],0,sizeof(Obj126),mem130+3);
}
/* FP64 OpenCL exp can differ from host libm in the last bits. */
static int close136(double a,double b){
 return isfinite(a)&&isfinite(b)&&fabs(a-b)<=1e-12*(1+fabs(a));
}
/* A rejected draft can cross the GPU threshold, then be replayed on CPU.
   Invalidate the rejected suffix before the first CPU-only replay. */
static void rewind130(const unsigned *lengths){
 for(unsigned i=0;i<6;i++)if(synced130[i]>lengths[i])synced130[i]=lengths[i];
}
static int run130(History109 *h,unsigned layer,unsigned count){
 Tile130 *m=tile130;unsigned start=h->count;
 REQUIRE(m&&layer<6&&count&&count<=B117&&start<=SLOTS-count);
 unsigned n=start+count,base=layer*SLOTS;

 /* Replay overwrites the entire suffix even if it is shorter than the draft. */
 unsigned first=synced130[layer]<start?synced130[layer]:start;
 unsigned args[]={base,start,n};
 for(unsigned i=0;i<2;i++)for(unsigned j=0;j<3;j++)
  REQUIRE(!clSetKernelArg(kern130[i],j+3,4,args+j));
 REQUIRE(!clSetKernelArg(kern130[2],1,4,&start)&&!clSetKernelArg(kern130[2],2,4,&n));
 size_t rows=count*QHEADS,qk[]={n,rows},av[]={HEAD,rows},local=128,global=rows*local;
 /* The in-order queue owns the host spans through the final blocking read. */
 for(unsigned i=0;i<2;i++)if(clEnqueueWriteBuffer(queue126,mem130[i],0,(base+first)*KDIM*8,(n-first)*KDIM*8,i?h->value[first]:h->key[first],0,NULL,NULL))goto drain;
 if(clEnqueueWriteBuffer(queue126,mem130[2],0,0,count*QDIM*8,m->q,0,NULL,NULL)||
    clEnqueueNDRangeKernel(queue126,kern130[0],2,NULL,qk,NULL,0,NULL,NULL)||
    clEnqueueNDRangeKernel(queue126,kern130[2],1,NULL,&global,&local,0,NULL,NULL)||
    clEnqueueNDRangeKernel(queue126,kern130[1],2,NULL,av,NULL,0,NULL,NULL)||
    clEnqueueReadBuffer(queue126,mem130[2],1,0,count*QDIM*8,m->y,0,NULL,NULL))goto drain;
 synced130[layer]=n;
 for(unsigned t=0;t<count;t++)for(unsigned j=0;j<QDIM;j++)REQUIRE(isfinite(m->y[t][j]));
 tiles136++;bytes136+=16ULL*rows*n;
 return 1;
drain:
 if(finish128(queue126))exit(5);
 return 0;
}
#endif
static int group130(Request112 *r,unsigned layer,const unsigned char *p,const Tensor *w,Block117 *m,unsigned count){
 REQUIRE(layer<6&&count&&count<=B117);
 History109 *h=r->h+layer;Batch110 *a=&r->scratch;
 REQUIRE(h->count<=SLOTS-count);
#ifdef _WIN32
 unsigned end=h->count+count;
 Schedule131 *s=enabled127&&!reason130&&team114>=1&&team114<=4&&eligible131(end,count)?&sched131[team114][count]:NULL;
 int projected=prefill129&&count>=2&&enabled127&&cache132&&!reason132;
 if(projected){
  m->out=0;
  if(!runProjection137(m,h,layer)){
   if(!reason132)reason132=2;
   release132();projected=0;
  }
 }
 int ready=0;
 if(s&&choose131(s)){
  if(tile130||open130()){
   for(unsigned t=0;t<count;t++){
    if(projected){memcpy(tile130->q[t],m->f[t].proj,QDIM*sizeof(double));continue;}
    double *x=count==1?a->input:m->f[t].input;
    double *k=h->key[h->count+t],*v=h->value[h->count+t];
    REQUIRE(project(p,w+2,0,QDIM,D,x,tile130->q[t])&&project(p,w,0,KDIM,D,x,k)&&project(p,w+3,0,KDIM,D,x,v));
    for(unsigned j=0;j<KDIM;j++)REQUIRE(isfinite(k[j])&&isfinite(v[j]));
   }
   double start131=now126();
   int valid=run130(h,layer,count);
   if(valid&&(hits130<6*B117||hits130/128!=(hits130+count)/128)){
    unsigned t=checks130%count;double exact[QDIM];Heads116 job={h,tile130->q[t],exact};
    h->count+=t;int ok=parallel114(heads116,&job);h->count-=t;REQUIRE(ok);
    checks130++;
    for(unsigned j=0;j<QDIM;j++)if(!close136(exact[j],tile130->y[t][j])){valid=0;reason130=3;break;}
   }
   if(valid){
    observe131(s,1,now126()-start131,count,end);
    hits130+=count;
    if(!projected){
     for(unsigned t=0;t<count;t++)REQUIRE(project(p,w+1,0,D,QDIM,tile130->y[t],count==1?a->y:m->f[t].y));
     h->count+=count;return 1;
    }
    for(unsigned t=0;t<count;t++)memcpy(m->f[t].gated,tile130->y[t],QDIM*sizeof(double));
    ready=1;
   }else{
    if(finish128(queue126))exit(5);
    if(!reason130)reason130=2;
   }
  }else reason130=1;
  if(reason130)release130();
 }
 if(projected){
  if(!ready){
   double start=now126();
   for(unsigned t=0;t<count;t++){
    Heads116 job={h,m->f[t].proj,m->f[t].gated};
    h->count+=t;int ok=parallel114(heads116,&job);h->count-=t;REQUIRE(ok);
   }
   if(s&&!reason130)observe131(s,0,now126()-start,count,end);
   cpu131+=count;
  }
  m->out=1;
  if(runProjection137(m,h,layer)){h->count+=count;return 1;}
  if(!reason132)reason132=2;
  release132(); /* Original CPU path rewrites the uncommitted suffix. */
 }
 cpuMs131=0;
#endif
 for(unsigned t=0;t<count;t++){
  if(count>1)memcpy(a->input,m->f[t].input,sizeof a->input);
  REQUIRE(att112(h,p,w,a));
  if(count>1)memcpy(m->f[t].y,a->y,sizeof a->y);
 }
 cpu131+=count;
#ifdef _WIN32
 if(s&&!reason130)observe131(s,0,cpuMs131,count,end);
#endif
 return 1;
}