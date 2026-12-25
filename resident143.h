#include "vocab121.h"
typedef struct {const unsigned char *b;const double *x;Choice111 best[MAX_THREADS114];Screen121 screen;} Head114;
static int logits114(void *ptr,unsigned lane,unsigned n);
#include "gpu126.h"
#include "offload143.h"
#ifdef _WIN32
__attribute__((target("avx2"))) static double score116(const unsigned char *,const double *);
static void fallback126(unsigned code){disabled126=code;free126();}
#endif
static int head112(const unsigned char *p,const Tensor *tab,const double *hidden,unsigned *selected){
 const Tensor *norm=tab+COUNT-2,*w=tab+COUNT-1;
 REQUIRE(!strcmp(norm->name,"output_norm.weight")&&norm->type==0&&norm->size==D*4);
 REQUIRE(!strcmp(w->name,"output.weight")&&w->rank==2&&w->type==8&&w->dim[0]==D&&w->dim[1]==VOCAB111);
 double x[D],ss=0;
 for(int i=0;i<D;i++)ss+=hidden[i]*hidden[i];
 REQUIRE(isfinite(ss)&&ss>0);
 for(int i=0;i<D;i++)x[i]=hidden[i]*f32(p+norm->off,i)/sqrt(ss/D+1e-5);
 Head114 h={.b=p+w->off,.x=x};
 if(accelerated)prepare121(&h.screen,x);
#ifdef _WIN32
 double cpuStart=0,gpuTime=0;
 int compare=0;unsigned winner=0;
 if(want126&&!disabled126){
  calls126++;
  if(!accelerated||w->size!=(size_t)VOCAB111*84*34)fallback126(1);
  else if(!ready126&&!start126(h.b))fallback126(2);
  else if((calls126%16==1)&&!room126(device126,1024))fallback126(3);
  else {
   double start=now126();
   if(!run126(x,&winner))fallback126(4);
   else if(result126[winner]!=score116(h.b+(size_t)winner*84*34,x))fallback126(5);
   else{
    gpuTime=now126()-start;
    compare=!base126||calls126%32==0||slow126>=2;
    if(!compare){
     slow126=gpuTime>base126*1.25?slow126+1:0;
     *selected=winner;hits126++;return 1;
    }
   }
  }
 }
 if(compare)cpuStart=now126();
#endif
 REQUIRE(parallel114(logits114,&h));
 Choice111 best=h.best[0];
 for(unsigned i=1;i<team114;i++)if(h.best[i].logit>best.logit)best=h.best[i];
#ifdef _WIN32
 if(compare){
  double ms=now126()-cpuStart;
  if((unsigned)best.id!=winner)fallback126(5);
  else{
   if(slow126>=2){
    if(gpuTime>ms*1.25)disabled126=6;
    slow126=0;
   }
   base126=base126?.5*(base126+ms):ms;
   hits126++;
  }
 }
#endif
 *selected=best.id;return *selected<VOCAB111;
}
/* Eight signed bytes per load, four independent accumulators per Q8 block. */
__attribute__((target("avx2")))
static double score116(const unsigned char *b,const double *x){
 __m256d sum=_mm256_setzero_pd();
 for(int j=0;j<D;j+=32,b+=34){
  __m256d a=_mm256_setzero_pd(),c=a;
  for(int k=0;k<32;k+=8){
   __m128i v=_mm_loadl_epi64((const __m128i *)(b+2+k));
   __m256d lo=_mm256_cvtepi32_pd(_mm_cvtepi8_epi32(v));
   __m256d hi=_mm256_cvtepi32_pd(_mm_cvtepi8_epi32(_mm_srli_si128(v,4)));
   a=_mm256_add_pd(a,_mm256_mul_pd(lo,_mm256_loadu_pd(x+j+k)));
   c=_mm256_add_pd(c,_mm256_mul_pd(hi,_mm256_loadu_pd(x+j+k+4)));
  }
  sum=_mm256_add_pd(sum,_mm256_mul_pd(_mm256_set1_pd(fp16(b)),_mm256_add_pd(a,c)));
 }
 double z[4];_mm256_storeu_pd(z,sum);return (z[0]+z[1])+(z[2]+z[3]);
}
static int logits114(void *ptr,unsigned lane,unsigned n){
 Head114 *h=ptr;
 const double *x=h->x;
 int start=VOCAB111*lane/n,end=VOCAB111*(lane+1)/n;
 Choice111 top[TOP111];
 for(int i=0;i<TOP111;i++)top[i]=(Choice111){-1,-INFINITY};
 const unsigned char *b=h->b+(size_t)start*(D/32)*34;
 for(int token=start;token<end;token++){
  double value=0;
#ifndef TRIA_COMPARE
  if(h->screen.safe&&upper121(b,&h->screen)<top[0].logit){b+=D/32*34;continue;}
#endif
  if(accelerated){value=score116(b,x);b+=D/32*34;}
  else for(int j=0;j<D;j+=32,b+=34){
   double dot=0;
   for(int k=0;k<32;k++)dot+=(int8_t)b[2+k]*x[j+k];
   value+=dot*fp16(b);
  }
  REQUIRE(isfinite(value));rank111(top,token,value);
#ifdef TRIA_COMPARE
  REQUIRE(fwrite(&value,sizeof(value),1,stdout)==1);
#endif
 }
 h->best[lane]=top[0];return 1; }
static int scan112(State110 *s,const unsigned char *p,const Tensor *w,Batch110 *a){
 REQUIRE(w[0].size==256&&w[1].size==256&&w[2].size==4*NC&&w[3].size==16*NC&&w[4].size==256&&w[6].size==4*WIDTH);
 for(int i=0;i<8;i++)if(i!=5&&i!=7)REQUIRE(w[i].type==0);
 REQUIRE(project(p,w+5,0,10304,D,a->input,a->proj));
 for(int i=0;i<NC;i++)
  a->mix[i]=conv110(s->delay[i],p+w[3].off+16*i,a->proj[WIDTH+i],f32(p+w[2].off,i));
 for(int h=0;h<HEADS110;h++){
  double dt=positive110(a->proj[WIDTH+NC+h]+f32(p+w[4].off,h));
  double decay=exp(dt*f32(p+w[0].off,h));
  REQUIRE(isfinite(dt)&&decay>=0&&decay<=1);
  const double *b=a->mix+WIDTH+(h/8)*STATE;
  for(int i=h*64;i<(h+1)*64;i++){
   double value=step110(s->memory[i],decay,dt,a->mix[i],f32(p+w[1].off,h),b,b+1024);
   a->gated[i]=value*silu110(a->proj[i]);
  }
 }
 for(int start=0;start<WIDTH;start+=512){
  double sq=0;
  for(int i=start;i<start+512;i++)sq+=a->gated[i]*a->gated[i];
  double scale=1/sqrt(sq/512+1e-5);
  for(int i=start;i<start+512;i++)a->gated[i]*=scale*f32(p+w[6].off,i);
 }
 return project(p,w+7,0,D,WIDTH,a->gated,a->y);
}
#include "schedule131.h"
static int att112(History109 *history,const unsigned char *p,const Tensor *t,Batch110 *a){
 double q[QDIM],k[KDIM],v[KDIM],y[QDIM];
 REQUIRE(project(p,t+2,0,QDIM,D,a->input,q)&&project(p,t,0,KDIM,D,a->input,k)&&project(p,t+3,0,KDIM,D,a->input,v));
#ifdef _WIN32
 double begin131=enabled127?now126():0;
#endif
 REQUIRE(attend109(history,q,k,v,y));
#ifdef _WIN32
 if(enabled127)cpuMs131+=now126()-begin131;
#endif
 return project(p,t+1,0,D,QDIM,y,a->y);
}
/* Per-request caches, retained weights. */
typedef struct {
 State110 s[23];
 History109 h[6];
 Batch110 scratch;
} Request112;
#include "batch143.h"
#include "matrix143.h"
#include "spec121.h"
#include "attention137.h"
static int forward117(const unsigned char *p,const Tensor *tab,Request112 *req,const unsigned *tokens,unsigned count,Block117 *m,int predict,unsigned *selected){
 REQUIRE(count==1||(count>=2&&count<=B117&&m));
 Batch110 *a=&req->scratch;
 for(unsigned b=0;b<count;b++){
 unsigned token=tokens[b];REQUIRE(token<VOCAB111);
 double *v=count==1?a->hidden[0]:m->f[b].v;
 for(unsigned i=0;i<D;i++){
  const unsigned char *b=p+tab->off+((size_t)token*D+i)/32*34;
  v[i]=fp16(b)*(int8_t)b[2+i%32];
 }
 }
 const char *ssm[]={"ssm_a","ssm_d","ssm_conv1d.bias","ssm_conv1d.weight","ssm_dt.bias","ssm_in.weight","ssm_norm.weight","ssm_out.weight","attn_norm.weight"};
 const char *moe[]={"exp_probs_b.bias","ffn_gate_inp.weight","ffn_down_shexp.weight","ffn_up_shexp.weight","ffn_up_exps.weight","ffn_down_exps.weight","attn_norm.weight"};
 const char *att[]={"attn_k.weight","attn_output.weight","attn_q.weight","attn_v.weight","attn_norm.weight"};
 unsigned stateCount=0,expertCount=0,attCount=0;
 for(int layer=0;layer<52;layer++){
  char prefix[32];snprintf(prefix,sizeof(prefix),"blk.%d.",layer);
  int idx=0;while(idx<COUNT&&strncmp(tab[idx].name,prefix,strlen(prefix)))idx++;
  REQUIRE(idx<COUNT);
  const Tensor *w=tab+idx;
  const char *key=w->name+strlen(prefix);
  int n=!strcmp(key,ssm[0])?9:!strcmp(key,moe[0])?7:5;
  REQUIRE(idx+n<=COUNT);
  for(int j=0;j<n;j++){
   char name[100];snprintf(name,sizeof(name),"%s%s",prefix,(n==9?ssm:n==7?moe:att)[j]);
   REQUIRE(!strcmp(w[j].name,name));
  }
  if(n==9){REQUIRE(++stateCount<=23);}
  else if(n==5){REQUIRE(++attCount<=6);}
  else expertCount++;
  REQUIRE(w[n-1].type==0&&w[n-1].size==4*D);


  if(count>1||(m&&n==9&&team114>1)){
   if(count==1)memcpy(m->f[0].v,a->hidden[0],sizeof m->f[0].v);
   m->count=count;
   m->p=p;m->w=w;
   for(unsigned b=0;b<count;b++){
    Frame117 *f=m->f+b;
    double ss=0;
    for(int i=0;i<D;i++)ss+=f->v[i]*f->v[i];
    for(int i=0;i<D;i++)f->input[i]=f->v[i]*f32(p+w[n-1].off,i)/sqrt(ss/D+1e-5);
   }
   if(n==9){
    m->out=0;REQUIRE(project132(m));
    REQUIRE(step118(req->s+stateCount-1,m));
    m->out=1;REQUIRE(project132(m));
   }else if(n==5){REQUIRE(group130(req,attCount-1,p,w,m,count));}
   else REQUIRE(moe118(m));
   for(unsigned b=0;b<count;b++)for(int i=0;i<D;i++){
    m->f[b].v[i]+=m->f[b].y[i];REQUIRE(isfinite(m->f[b].v[i]));
   }
   if(count==1)memcpy(a->hidden[0],m->f[0].v,sizeof m->f[0].v);
   continue;
  }
   double *v=a->hidden[0];
   double ss=0;
   for(int i=0;i<D;i++)ss+=v[i]*v[i];
   for(int i=0;i<D;i++)a->input[i]=v[i]*f32(p+w[n-1].off,i)/sqrt(ss/D+1e-5);
   if(n==9){REQUIRE(scan112(req->s+stateCount-1,p,w,a));}
   else if(n==5){REQUIRE(group130(req,attCount-1,p,w,m,1));}
   else {unsigned ids[ROUTES];REQUIRE(route110(p,w,a->input,a->y,ids));}
   for(int i=0;i<D;i++){
    v[i]+=a->y[i];REQUIRE(isfinite(v[i]));
   }
 }
 REQUIRE(stateCount==23&&expertCount==23&&attCount==6);
 return !predict||head112(p,tab,count==1?a->hidden[0]:m->f[count-1].v,selected);
}
/* One resident conversation. Reuse only a strict, byte-for-byte token prefix.
   The final generated piece has not been evaluated when the reply hits its cap. */
static Request112 *saved115;
static unsigned prefix115[SLOTS],used115;
static void clear115(void){
#ifdef _WIN32
 reset138();
#endif
 free(saved115);saved115=NULL;used115=0;
 memset(prefix115,0,sizeof(prefix115));
}
#include "affinity125.h"
#include "scheduler125.h"
static int generate112(int adaptive,int speculate,char mode,const unsigned char *p,const Tensor *tab,unsigned *tokens,unsigned n,unsigned limit){
 REQUIRE(n&&n<=MAX_IN&&limit<=MAX_OUT&&n+limit<=SLOTS);
 printf("input");
 for(unsigned i=0;i<n;i++)printf(" %u",tokens[i]);
 puts("");fflush(stdout);
 if(!limit){puts("done count");fflush(stdout);return 1;}
 if(mode!='C'||used115>=n||memcmp(prefix115,tokens,used115*sizeof(unsigned)))clear115();
 resume143(used115!=0);
 Request112 *req=saved115?saved115:calloc(1,sizeof(*req));REQUIRE(req);
 if(mode!='F')saved115=req;
 if(mode!='F'){printf("cached %u\n",used115);fflush(stdout);}
 memcpy(prefix115,tokens,n*sizeof(unsigned));
 unsigned next=0;int ok=1;
 Schedule124 policy124={0};if(adaptive)policy124.prev=sample124();
 Block117 *batch=malloc(sizeof(Block117));
 for(unsigned i=used115;i<n&&ok;){
  if(adaptive)adjust124(&policy124);
  unsigned take=batch?width118(n-i,team114,accelerated):1;
#ifdef _WIN32
  remaining142=n-i-take;
#endif
  prefill129=1;
  ok=forward117(p,tab,req,tokens+i,take,batch,i+take==n,&next);
  prefill129=0;
  if(ok){
   printf("prefill %u %u\n",i+take,take);
   fflush(stdout);
  }
  i+=take;
 }
 used115=n;
 const char *reason="limit";
 Save120 *save=NULL;
 unsigned tried=0,accepted=0;
 Policy121 policy={2,0,0};
 int enabled=speculate&&accelerated&&batch&&limit>2;
 for(unsigned emitted=0;emitted<limit&&ok;){
  if(adaptive)adjust124(&policy124);
  if(next<1000){reason=next==11?"eos":"control";break;}
  printf("piece %u ",next);ok=decode112(next);puts("");fflush(stdout);
  emitted++;
  if(!ok||emitted==limit)break;
  unsigned seq[4]={next},pred[4],draft=0;
  prefix115[used115]=next;
  unsigned left=limit-emitted-1;
  if(policy.cool)policy.cool--;
  else if(enabled&&left){
   draft=(speculate==2?auto120:propose120)(prefix115,used115+1,left<policy.width?left:policy.width,seq+1);
   if(draft&&!save){
    save=malloc(sizeof *save);
    if(!save){enabled=0;draft=0;}
   }
  }
  if(!draft){
   used115++;
   ok=forward117(p,tab,req,seq,1,batch,1,&next);
   continue;
  }
  capture120(save,req);
  ok=forward117(p,tab,req,seq,draft+1,batch,0,&next)&&verify120(p,tab,batch,draft+1,pred);
  if(!ok)break;
  unsigned hit=0;
  while(hit<draft&&pred[hit]==seq[hit+1])hit++;
  tried+=draft;accepted+=hit;feedback121(&policy,draft,hit);
  if(hit<draft){
   restore120(req,save);
#ifdef _WIN32
   rewind130(save->lengths);
#endif
   ok=forward117(p,tab,req,seq,hit+1,batch,0,&next);
   if(!ok)break;
   if(policy.misses>=2)enabled=0;
  }
  memcpy(prefix115+used115,seq,(hit+1)*sizeof(unsigned));
  used115+=hit+1;next=pred[hit];
  for(unsigned j=1;j<=hit&&ok;j++){
   printf("piece %u ",seq[j]);ok=decode112(seq[j]);puts("");emitted++;
  }
  fflush(stdout);
 }
 free(save);
 if(speculate&&ok)printf("draft %u %u %u\n",tried,accepted,policy.misses);
 free(batch);
#ifdef _WIN32
 release130();
#endif
 if(enabled127||reason127){
  end127();report132();
  if(prepared141)printf("prefetch %u %u\n",prepared141,used141);
  printf("experts %u %u %u %u %u %llu %u %u %u %u %u %u %u %u %u %llu %u %u %u %u %u %u %u %u %u\n",used127,checked127,reason127,cache128,transfers128,wait128,prompt129,tiles129,hits130,checks130,reason130,cpu131,trials131,holds131,tiles136,bytes136,routes138,checks138,loads138,dual139,holds139,evict139,reused140,forecasts140,hits140);
 }
 if(want126&&ok){
  if(ready126&&!scrub126()){free126();disabled126=4;}
  printf("gpu %u %u %d\n",calls126,hits126,disabled126);
 }
 if(mode=='F'){free(req);clear115();}
 REQUIRE(ok);
 printf("done %s\n",reason);fflush(stdout);return 1;
}
static int serve112(const unsigned char *p,const Tensor *tab){
 REQUIRE(init112()&&prepare119(p,tab));
 printf("weights %u %zu\n",entries119,bytes119);
 puts(accelerated?"ready avx2":"ready scalar");fflush(stdout);
 char line[3*MAX_BYTES+16];
 while(fgets(line,sizeof(line),stdin)){
  char *end=strchr(line,'\n');REQUIRE(end);*end=0;
  if(!strcmp(line,"reset")){clear115();continue;}
  char *space=strchr(line,' ');REQUIRE(space);
  *space=0;
  if(!strcmp(line,"warm")){
   if(ready126)free126();
   begin127(1,p,tab);begin132(!strcmp(space+1,"matrices"),p,tab);report132();
   printf("warm %u %u\n",cache128,reason127);fflush(stdout);continue;
  }
  int matrices=line[0]=='J'?2:line[0]=='M';
  int expert=line[0]=='E'||matrices!=0;
  int gpu=line[0]=='G';
  int hybrid=line[gpu+expert]=='H';
  int adaptive=line[gpu+expert+hybrid]=='D';
  char *cmd=line+gpu+expert+hybrid+adaptive;
  int speculate=cmd[0]=='A'?2:cmd[0]=='S';
  cmd+=(speculate!=0);
  if(adaptive||hybrid||gpu||expert)REQUIRE(*cmd&&strchr("CNF",*cmd));
  char mode='F',*num=cmd;
  if(strchr("CNF",cmd[0])&&cmd[0]){
   mode=cmd[0];REQUIRE(cmd[1]>='1'&&cmd[1]<='4'&&(unsigned)(cmd[1]-'0')<=capacity115);
   pthread_mutex_lock(&lock114);team114=cmd[1]-'0';pthread_mutex_unlock(&lock114);
   num+=2;
  }
  char *tail;long limit=strtol(num,&tail,10);
  REQUIRE(!*tail&&limit>=0&&limit<=MAX_OUT);
  unsigned tokens[MAX_IN],n=0;
  if(!encode112(space+1,tokens,&n)||n+limit>SLOTS){puts("reject");fflush(stdout);continue;}
  want126=gpu&&limit;calls126=hits126=0;
  if(disabled126==6)disabled126=0;
  base126=0;slow126=0;
  if(limit&&!gpu&&ready126)free126();
  if(!gpu)disabled126=0;
  reset131();tiles136=0;bytes136=0;hits130=checks130=reason130=0;
  if(limit){begin127(expert,p,tab);begin132(matrices,p,tab);}
#ifndef _WIN32
  if(gpu)disabled126=1;
#endif
  if(hybrid&&limit){
   unsigned k=prefer125(adaptive?capacity115:team114);
   if(!k)REQUIRE(release125());
   printf("placement %u\n",k);fflush(stdout);
  }
  REQUIRE(generate112(adaptive,speculate,mode,p,tab,tokens,n,(unsigned)limit));
  REQUIRE(release125());
 }
 return 1;
}