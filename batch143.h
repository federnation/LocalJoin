#include <stdatomic.h>
enum { B117=8 };
/* Bias towards balanced tiles and avoid a single-token tail. */
static unsigned width118(unsigned left,unsigned threads,int simd){
 unsigned cap=simd?2*threads:threads;
 if(!left||!threads||threads>4)return 0;
 if(left<=cap)return left;
 if(cap>2&&left==cap+1)return cap-1;
 return cap;
}
typedef struct {unsigned id,count,token[4],slot[4];} Job118;
typedef struct {
 double v[D],input[D],y[D],proj[10304],mix[NC],gated[WIDTH];
} Frame117;
typedef struct {
 const unsigned char *p;
 const Tensor *w;
 Frame117 f[B117];
 unsigned count,ids[B117][ROUTES],jobs;
 double weight[B117][ROUTES],partial[B117][ROUTES+1][D];
 Job118 job[B117*(ROUTES+1)];
 atomic_uint cursor;
 State110 *state;
 int out,queued;
 unsigned layer138,route138[2],n138[2],token138[2][B117],slot138[2][B117];
 double started139;
} Block117;
/* A lane owns complete head groups across every position, so recurrent
   memory and the normalization groups never cross a lane boundary. */
static int state118(void *ptr,unsigned lane,unsigned n){
 Block117 *m=ptr;const Tensor *w=m->w;const unsigned char *p=m->p;State110 *s=m->state;
 for(unsigned g=lane;g<8;g+=n)for(unsigned t=0;t<m->count;t++){
  Frame117 *a=m->f+t;
  for(unsigned j=0;j<768;j++){
   unsigned i=j<512?g*512+j:WIDTH+g*128+(j-512)%128+((j-512)/128)*1024;
   a->mix[i]=conv110(s->delay[i],p+w[3].off+16*i,a->proj[WIDTH+i],f32(p+w[2].off,i));
  }
  for(unsigned h=g*8;h<(g+1)*8;h++){
  double dt=positive110(a->proj[WIDTH+NC+h]+f32(p+w[4].off,h));
  double decay=exp(dt*f32(p+w[0].off,h));
  REQUIRE(isfinite(dt)&&decay>=0&&decay<=1);
  const double *b=a->mix+WIDTH+(h/8)*STATE;
  for(unsigned i=h*64;i<(h+1)*64;i++){
   double value=step110(s->memory[i],decay,dt,a->mix[i],f32(p+w[1].off,h),b,b+1024);
   a->gated[i]=value*silu110(a->proj[i]);
  }
 }

  int start=(int)g*512;
  double sq=0;
  for(int i=start;i<start+512;i++)sq+=a->gated[i]*a->gated[i];
  double scale=1/sqrt(sq/512+1e-5);
  for(int i=start;i<start+512;i++)a->gated[i]*=scale*f32(p+w[6].off,i);
 }
 return 1;
}


static int step118(State110 *s,Block117 *m){
 const Tensor *w=m->w;
 REQUIRE(w[0].size==256&&w[1].size==256&&w[2].size==4*NC&&w[3].size==16*NC&&w[4].size==256&&w[6].size==4*WIDTH);
 for(int i=0;i<8;i++)if(i!=5&&i!=7)REQUIRE(w[i].type==0);

 m->state=s;return parallel114(state118,m);
}

/* Decode a packed weight once for four vectors. Preserve the AVX2 reduction
   tree of the single-token worker, including block scale application. */
__attribute__((target("avx2")))
static inline __attribute__((always_inline)) int vectors118(const unsigned char *q,unsigned rows,unsigned cols,
                    const double **x,double **y,unsigned width){
 for(unsigned r=0;r<rows;r++){
  double sum[4]={0};
  for(unsigned k=0;k<cols;k+=64,q+=18){
   __m256d a[4],b[4];
   for(unsigned t=0;t<width;t++)a[t]=b[t]=_mm256_setzero_pd();
   for(unsigned j=0;j<16;j+=2){
    __m256d u=_mm256_loadu_pd(lanes[q[j+2]]),v=_mm256_loadu_pd(lanes[q[j+3]]);
    for(unsigned t=0;t<width;t++){
     a[t]=_mm256_add_pd(a[t],_mm256_mul_pd(u,_mm256_loadu_pd(x[t]+k+4*j)));
     b[t]=_mm256_add_pd(b[t],_mm256_mul_pd(v,_mm256_loadu_pd(x[t]+k+4*j+4)));
    }
   }
   for(unsigned t=0;t<width;t++){
    double z[4];_mm256_storeu_pd(z,_mm256_add_pd(a[t],b[t]));
    sum[t]+=fp16(q)*((z[0]+z[1])+(z[2]+z[3]));
   }
  }
  for(unsigned t=0;t<width;t++){REQUIRE(isfinite(sum[t]));y[t][r]=sum[t];}
 }
 return 1;
}
__attribute__((target("avx2")))
static int tail118(const unsigned char *q,unsigned rows,unsigned cols,const double **x,double **y,unsigned count){
 return count==2?vectors118(q,rows,cols,x,y,2):vectors118(q,rows,cols,x,y,3);
}
__attribute__((target("avx2")))
static int four117(const unsigned char *q,unsigned rows,unsigned cols,const double **x,double **y){
 return vectors118(q,rows,cols,x,y,4);
}
static int tile118(const unsigned char *q,unsigned rows,unsigned cols,const double **x,double **y,unsigned count){
 REQUIRE(count>=1&&count<=B117);
 if(!accelerated){
  for(unsigned i=0;i<count;i++){
   Matrix114 m={q,rows,cols,x[i],y[i]};
   REQUIRE(stripe114(&m,0,1));
  }
  return 1;
 }
 while(count>=4){
  REQUIRE(four117(q,rows,cols,x,y));
  count-=4;x+=4;y+=4;
 }
 if(count>=2)return tail118(q,rows,cols,x,y,count);
 return !count||(fma119?stream122:rows113)(q,rows,cols,*x,*y);
}
static int matrix117(void *arg,unsigned lane,unsigned n){
 Block117 *m=arg;
 unsigned rows=m->out?D:10304,cols=m->out?WIDTH:D;
 const Tensor *w=m->w+(m->out?7:5);
 REQUIRE(w->type==42&&w->rank==2&&w->dim[0]==cols&&w->dim[1]==rows&&w->size>=(size_t)rows*(cols/64)*18);
 unsigned start=rows*lane/n,len=rows*(lane+1)/n-start;
 const double *x[B117];double *y[B117];
 for(unsigned i=0;i<m->count;i++){
  Frame117 *f=m->f+i;
  x[i]=m->out?f->gated:f->input;y[i]=(m->out?f->y:f->proj)+start;

 }
 return tile118(m->p+w->off+(size_t)start*(cols/64)*18,len,cols,x,y,m->count);
}

/* Build jobs after all routes are known. Shared first, then routed experts.
   Disjoint result slots allow unordered execution with ordered reduction. */
static int chooseBlock118(void *ptr,unsigned lane,unsigned n){
 Block117 *m=ptr;
 for(unsigned i=lane;i<m->count;i+=n)
  REQUIRE(choose118(m->p,m->w,m->f[i].input,m->ids[i],m->weight[i]));
 return 1;
}
static int group118(Block117 *m){
 unsigned last[EXPERTS+1]={0};
 m->jobs=0;
 for(unsigned s=0;s<=ROUTES;s++)for(unsigned i=0;i<m->count;i++){
  unsigned id=s?m->ids[i][s-1]:EXPERTS;
  REQUIRE(!s||id<EXPERTS);
  if(!last[id]||m->job[last[id]-1].count==4){
   REQUIRE(m->jobs<B117*(ROUTES+1));
   m->job[m->jobs]=(Job118){.id=id};
   last[id]=++m->jobs;
  }
  Job118 *j=m->job+last[id]-1;
  j->slot[j->count]=s;j->token[j->count++]=i;
 }
 return 1;
}
static int project118(const unsigned char *p,const Tensor *w,unsigned id,unsigned rows,unsigned cols,
                      const double **x,double **y,unsigned count){
 REQUIRE(w->type==42&&w->dim[0]==cols&&w->dim[1]==rows);
 REQUIRE((w->rank==2&&!id)||(w->rank==3&&id<w->dim[2]));
 size_t stride=(size_t)rows*(cols/64)*18;
 REQUIRE(id<w->size/stride);
 return tile118(p+w->off+stride*id,rows,cols,x,y,count);
}
static int jobs118(void *ptr,unsigned lane,unsigned n){
 Block117 *m=ptr;
 (void)lane;(void)n;
 double h[4][SHARED];
 for(;;){
  unsigned idx=atomic_fetch_add_explicit(&m->cursor,1,memory_order_relaxed);
  if(idx>=m->jobs)return 1;
  Job118 *j=m->job+idx;
  int shared=j->id==EXPERTS;
  if(m->queued&&(shared||m->route138[0]==j->id+1||m->route138[1]==j->id+1))continue;
  unsigned id=shared?0:j->id,inner=shared?SHARED:INNER;
  const double *x[4],*hidden[4];double *dst[4],*tmp[4];
  for(unsigned i=0;i<j->count;i++){
   x[i]=m->f[j->token[i]].input;dst[i]=m->partial[j->token[i]][j->slot[i]];
   hidden[i]=tmp[i]=h[i];
  }
  if(!shared)warm123(m->p,m->w+5,id,budget123(n,j->count,entries119!=0));
  unsigned next=atomic_load_explicit(&m->cursor,memory_order_relaxed);
  if(next<m->jobs&&next==idx+1&&m->job[next].id<EXPERTS)
   warm123(m->p,m->w+4,m->job[next].id,budget123(n,m->job[next].count,entries119!=0));
  REQUIRE(project118(m->p,m->w+(shared?3:4),id,inner,D,x,tmp,j->count));
  for(unsigned i=0;i<j->count;i++)relu118(tmp[i],inner);
  REQUIRE(project118(m->p,m->w+(shared?2:5),id,D,inner,hidden,dst,j->count));
 }
}
/* Only prefill uses the 2-D kernel. Keep the CPU job list intact so a failed
   transfer or comparison can replay every slot before ordered reduction. */
static int prefill129;
#ifdef _WIN32
_Static_assert((int)B117==MAX129,"prompt tile capacity");
/* History is local to this prompt. Limit packing to one new bank per
   layer visit, with one replacement per layer to bound churn. */
static void pressure139(Balance139 *p,double cpu,double wait,unsigned active){
 if(!active)return;
 if(wait>0.15&&wait>cpu*0.25){
  if(++p->pressure>=2){p->cool=8;p->pressure=0;}
 }else p->pressure=0;
}
/* Score next-tile demand before observing this tile. The fixed-point
   average has 32 units per position and decays by one quarter per tile.
   Routing always comes from the model. Forecasts affect storage only. */
static void predict140(unsigned layer,const unsigned *hits,unsigned positions){
 unsigned *trend=trend140[layer],last=forecast140[layer],top=0;
 if(last){forecasts140++;hits140+=hits[last-1]!=0;}
 for(unsigned i=0;i<EXPERTS;i++){
  trend[i]=(3*trend[i]+32*hits[i])/4;
  if(trend[i]>trend[top])top=i;
 }
 forecast140[layer]=trend[top]?top+1:0;
 /* Require two consecutive confirmations of the same forecast. Each
    confirming tile must route at least half its positions to that expert. */
 if(last==top+1&&hits[top]>=2&&2*hits[top]>=positions){
  if(confirmations142[layer]<REQUIRED_CONFIRMATIONS142)confirmations142[layer]++;
 }else confirmations142[layer]=0;
}
static int select138(Block117 *m,unsigned layer){
 REQUIRE(layer<LAYERS127&&m->count<=B117);
 m->layer138=layer;
 for(unsigned b=0;b<2;b++)m->route138[b]=m->n138[b]=0;
 if(m->count<2||!m->jobs)return 1;
 Balance139 *plan=balance139+layer;
 unsigned *votes=votes138[layer],*slot=hot138+2*layer,hits[EXPERTS]={0};
 if(++plan->age%16==0)for(unsigned id=0;id<EXPERTS;id++)votes[id]/=2;
 unsigned best=EXPERTS;
 for(unsigned i=0;i<m->count;i++)for(unsigned k=0;k<ROUTES;k++){
  unsigned id=m->ids[i][k];REQUIRE(id<EXPERTS);
  for(unsigned j=0;j<k;j++)REQUIRE(id!=m->ids[i][j]);
  votes[id]++;hits[id]++;
 }
 predict140(layer,hits,m->count);
 unsigned score[EXPERTS];
 for(unsigned id=0;id<EXPERTS;id++){
  score[id]=votes[id]+trend140[layer][id]/8;
  if(hits[id]&&id+1!=slot[0]&&id+1!=slot[1]&&(best==EXPERTS||score[id]>score[best]))best=id;
 }
 unsigned budget=2;
 if(plan->cool){
  plan->cool--;holds139++;
  budget=plan->cool>=4?0:1;
 }
 if(!budget)return 1;
 if(best<EXPERTS&&budget==2){
  unsigned dest=!slot[0]?0:!slot[1]?1:(score[slot[0]-1]<=score[slot[1]-1]?0:1);
  unsigned old=slot[dest];
  int admit=old?(!plan->replaced&&plan->age>=(prior140[2*layer+dest]?4u:16u)&&score[best]>=score[old-1]+12):
                 votes[best]>=(dest?12u:4u);
  if(admit&&(!slot[0]||hits[best]>=2)){
   unsigned index=2*layer+dest;
   REQUIRE(admit141(m->p,m->w+4,index,best+1));
   if(old){evict139++;plan->replaced=1;}
   prior140[index]=0;slot[dest]=best+1;loads138++;seen138[index]=0;
  }
 }
 for(unsigned b=0;b<2;b++){
  unsigned route=slot[b];
  if(!route||!hits[route-1])continue;
  if(budget==1&&slot[1-b]){
   unsigned other=hits[slot[1-b]-1];
   if(other>hits[route-1]||(other==hits[route-1]&&b))continue;
  }
  for(unsigned i=0;i<m->count;i++)for(unsigned k=0;k<ROUTES;k++)if(m->ids[i][k]+1==route){
   unsigned j=m->n138[b]++;
   m->token138[b][j]=i;m->slot138[b][j]=k+1;
   memcpy(rin138[b]+j*D,m->f[i].input,sizeof(double)*D);
  }
  m->route138[b]=route;
 }
 return 1;
}
static int accept138(Block117 *m){
 REQUIRE(m->layer138<LAYERS127);
 for(unsigned b=0;b<2;b++)if(m->route138[b]){
  unsigned index=m->layer138*2+b,n=m->n138[b];
  REQUIRE(n&&n<=m->count&&m->route138[b]==hot138[index]);
  for(unsigned j=0;j<n*D;j++)REQUIRE(isfinite(rout138[b][j]));
  if(!(seen138[index]%16)){
   unsigned j=(seen138[index]/16)%n;
   double ref[D]={0};
   REQUIRE(branch(m->p,m->w+4,m->w+5,m->route138[b]-1,INNER,m->f[m->token138[b][j]].input,ref,1));
   checks138++;
   for(unsigned k=0;k<D;k++)REQUIRE(ref[k]==rout138[b][j*D+k]);
  }
 }
 for(unsigned b=0;b<2;b++)if(m->route138[b]){
  for(unsigned j=0;j<m->n138[b];j++)
   memcpy(m->partial[m->token138[b][j]][m->slot138[b][j]],rout138[b]+j*D,D*sizeof(double));
  unsigned index=2*m->layer138+b;
  if(!seen138[index]&&prior140[index]==m->route138[b])reused140++;
  seen138[index]++;routes138+=m->n138[b];
  SecureZeroMemory(rin138[b],sizeof rin138[b]);SecureZeroMemory(rout138[b],sizeof rout138[b]);
 }
 dual139+=m->route138[0]&&m->route138[1];
 return 1;
}
static int queue129(Block117 *m){
 if(!prefill129||!enabled127)return 0;
 unsigned j=0;while(j<LAYERS127&&map127[j]!=m->w)j++;
 const double *src[B117];
 for(unsigned i=0;i<m->count;i++)src[i]=m->f[i].input;
 if(j==LAYERS127||!select138(m,j)||!submit129(j,src,m->count)){fail127(3);return 0;}
 for(unsigned b=0;b<2;b++)if(m->route138[b]&&!submit138(j*2+b,m->n138[b],b)){fail127(3);return 0;}
 m->started139=now126();
 return 1;
}
static int collect129(Block117 *m){
 double *dst[B117];
 for(unsigned i=0;i<m->count;i++)dst[i]=m->partial[i][0];
 double cpu=now126()-m->started139;
 unsigned long long before=wait128;
 if(!read129(dst,m->count)){fail127(3);return 0;}
 /* Sample one position per layer on the first tile, then rotate lanes. */
 if(tiles129<23||tiles129%32==0){
  unsigned i=(tiles129+tiles129/32)%m->count;
  double ref[D]={0};
  if(!branch(m->p,m->w+3,m->w+2,0,SHARED,m->f[i].input,ref,1)){fail127(3);return 0;}
  checked127++;
  for(unsigned j=0;j<D;j++)if(dst[i][j]!=ref[j]){fail127(4);return 0;}
 }
 unsigned active=!!m->route138[0]+!!m->route138[1];
 pressure139(balance139+m->layer138,cpu,(wait128-before)/1000.0,active);
 if(active&&!accept138(m)){fail127(4);return 0;}
 tiles129++;prompt129+=m->count;used127+=m->count;
 unsigned nextLayer=m->layer138+1;
 if(nextLayer<LAYERS127)schedule141(m->p,nextLayer);
 else if(remaining142>=2)schedule141(m->p,0);
 return 1;
}
#else
static int queue129(Block117 *m){(void)m;return 0;}
static int collect129(Block117 *m){(void)m;return 0;}
#endif
static int moe118(Block117 *m){
 REQUIRE(m->count>=1&&m->count<=B117);
 REQUIRE(parallel114(chooseBlock118,m)&&group118(m));
 /* Start the longest jobs first to limit idle lanes at the final barrier. */
 for(unsigned i=1;i<m->jobs;i++){
  Job118 a=m->job[i];unsigned j=i;
  while(j && a.count*(1+(a.id==EXPERTS))>m->job[j-1].count*(1+(m->job[j-1].id==EXPERTS))){
   m->job[j]=m->job[j-1];j--;
  }
  m->job[j]=a;
 }
 m->queued=queue129(m);
 atomic_init(&m->cursor,0);
 int success=parallel114(jobs118,m);
 if(m->queued&&!collect129(m)){
  m->queued=0;atomic_store(&m->cursor,0);
  REQUIRE(success&&parallel114(jobs118,m));
 }
 REQUIRE(success);
 for(unsigned i=0;i<m->count;i++){
  memcpy(m->f[i].y,m->partial[i][0],D*sizeof(double));
  for(unsigned j=0;j<ROUTES;j++)reduce118(m->f[i].y,m->partial[i][j+1],m->weight[i][j]);
 }
 return 1;
}