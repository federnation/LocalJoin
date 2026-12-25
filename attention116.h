/* Incremental grouped-query attention for the pinned Nemotron diagnostic. */
enum { HEAD=128, QHEADS=32, KVHEADS=2, QDIM=HEAD*QHEADS, KDIM=HEAD*KVHEADS, SLOTS=4096 };
typedef struct {
 unsigned count;
 double key[SLOTS][KDIM],value[SLOTS][KDIM];
} History109;

typedef struct {History109 *cache;const double *q;double *out;} Heads116;
static int heads116(void *ptr,unsigned lane,unsigned n);
static int attend109(History109 *cache,const double *q,const double *k,const double *v,double *out){
 unsigned pos=cache->count;
 REQUIRE(pos<SLOTS);
 for(unsigned i=0;i<KDIM;i++)REQUIRE(isfinite(k[i])&&isfinite(v[i]));
 memcpy(cache->key[pos],k,KDIM*sizeof(double));
 memcpy(cache->value[pos],v,KDIM*sizeof(double));
 Heads116 job={cache,q,out};
 REQUIRE(parallel114(heads116,&job));cache->count++;return 1;
}
static int heads116(void *ptr,unsigned lane,unsigned n){
 Heads116 *job=ptr;History109 *cache=job->cache;
 const double *q=job->q;double *out=job->out;
 unsigned pos=cache->count;
 for(unsigned h=QHEADS*lane/n;h<QHEADS*(lane+1)/n;h++){
  int base=h/(QHEADS/KVHEADS)*HEAD;
  double scores[SLOTS],peak=-INFINITY,total=0;
  for(unsigned j=0;j<=pos;j++){
   double dot=0;
   for(int a=0;a<HEAD;a++)dot+=q[h*HEAD+a]*cache->key[j][base+a];
   REQUIRE(isfinite(dot));
   scores[j]=dot/sqrt((double)HEAD);
   if(scores[j]>peak)peak=scores[j];
  }
  for(unsigned j=0;j<=pos;j++){
   scores[j]=exp(scores[j]-peak);total+=scores[j];
  }
  REQUIRE(total>=1&&isfinite(total));
  double sum[HEAD]={0};
  for(unsigned j=0;j<=pos;j++){
   const double *v=cache->value[j]+base;
   for(int a=0;a<HEAD;a++)sum[a]+=scores[j]*v[a];
  }
  for(int a=0;a<HEAD;a++){REQUIRE(isfinite(sum[a]));out[h*HEAD+a]=sum[a]/total;}
 }
 return 1;
}
static int layer109(const unsigned char *p,const Tensor *tab,unsigned id,History109 *history){
 const char *names[]={"k","output","q","v","norm"};
 const Tensor *w[5]={0};
 for(int i=0;i<5;i++){
  char name[96];
  snprintf(name,sizeof(name),"blk.%u.attn_%s.weight",id,names[i]);
  for(int j=0;j<COUNT;j++)if(!strcmp(tab[j].name,name))w[i]=tab+j;
  REQUIRE(w[i]&&w[i]->rank==(i==4?1u:2u));
 }
 REQUIRE(w[4]->type==0&&w[4]->size==4*D);
 double x[D],k[KDIM],v[KDIM],q[QDIM],heads[QDIM],y[D],sq=0,sum=0;
 const unsigned sequence[]={42,0,131071,42};
 memset(history,0,sizeof(*history));
 for(unsigned pos=0;pos<4;pos++){
  double ss=0;
  for(unsigned i=0;i<D;i++){
   const unsigned char *b=p+tab->off+((size_t)sequence[pos]*D+i)/32*34;
   x[i]=fp16(b)*(int8_t)b[2+i%32];ss+=x[i]*x[i];
  }
  for(unsigned i=0;i<D;i++)x[i]*=f32(p+w[4]->off,i)/sqrt(ss/D+1e-5);
  REQUIRE(project(p,w[2],0,QDIM,D,x,q)&&project(p,w[0],0,KDIM,D,x,k)&&project(p,w[3],0,KDIM,D,x,v));
  REQUIRE(attend109(history,q,k,v,heads));
  REQUIRE(project(p,w[1],0,D,QDIM,heads,y));
  for(unsigned i=0;i<D;i++){sq+=y[i]*y[i];sum+=y[i]*(1+(pos*D+i)%17);}
#ifdef TRIA_COMPARE
  REQUIRE(fwrite(y,sizeof(double),D,stdout)==D);
#endif
 }
 REQUIRE(isfinite(sq)&&sq>0&&isfinite(sum));
#ifndef TRIA_COMPARE
 printf("{\"block\":%u,\"norm\":%.16g,\"score\":%.16g}",id,sqrt(sq),sum);
#endif
 return 1;
}
static int attention109(const unsigned char *p,const Tensor *tab){
 const unsigned ids[]={5,12,19,26,33,42};
 History109 *h=calloc(1,sizeof(*h));REQUIRE(h);
 for(unsigned i=0;i<6;i++){
#ifndef TRIA_COMPARE
  if(i)putchar(',');
#endif
  if(!layer109(p,tab,ids[i],h)){free(h);return 0;}
 }
 free(h);return 1;
}