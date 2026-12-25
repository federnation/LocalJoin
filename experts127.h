/* TRIA CPU diagnostic. GGUF type 42 here is specific to the pinned file. */
enum { ROUTES=6, EXPERTS=128, INNER=1856, SHARED=3712 };
#include "cache119.h"
static double f32(const unsigned char *p,size_t index){
 float v;memcpy(&v,p+4*index,sizeof(v));return v;
}
#include "prefetch123.h"
/* One scale per 64 contiguous columns. No dense weight expansion. */
typedef struct {const unsigned char *q;unsigned rows,cols;const double *x;double *y;} Matrix114;
static int stripe114(void *ptr,unsigned lane,unsigned n);
static int projection116(int split,const unsigned char *base,const Tensor *t,unsigned expert,
                   unsigned rows,unsigned cols,const double *x,double *y){
 REQUIRE(t->type==42&&cols&&!(cols%64)&&rows&&t->dim[0]==cols&&t->dim[1]==rows);
 REQUIRE((t->rank==2&&!expert)||(t->rank==3&&expert<t->dim[2]));
 size_t stride=(size_t)rows*(cols/64)*18;
 REQUIRE(stride&&expert<t->size/stride);
 const unsigned char *q=base+t->off+stride*expert;
 if(!split&&entries119&&(cols==SHARED||rows==SHARED)){
  const Tile119 *tile=find119(q);
  if(tile)return cached119(tile,rows,cols,x,y);
 }
 Matrix114 m={q,rows,cols,x,y};
 return split?parallel114(stripe114,&m):stripe114(&m,0,1);
}
static int project(const unsigned char *base,const Tensor *t,unsigned expert,
 unsigned rows,unsigned cols,const double *x,double *y){
 return projection116(1,base,t,expert,rows,cols,x,y);
}
static int stripe114(void *ptr,unsigned lane,unsigned n){
 const Matrix114 *m=ptr;
 unsigned start=m->rows*lane/n,rows=m->rows*(lane+1)/n-start,cols=m->cols;
 const unsigned char *q=m->q+(size_t)start*(cols/64)*18;
 const double *x=m->x;double *y=m->y+start;
 if(accelerated&&fma119)return stream122(q,rows,cols,x,y);
 if(accelerated)return rows113(q,rows,cols,x,y);
 for(unsigned row=0;row<rows;row++){
  double acc=0;
  for(unsigned k=0;k<cols;k+=64,q+=18){
   double scale=fp16(q),dot=0;
   for(unsigned j=0;j<16;j++){
    unsigned b=q[j+2];
    if(b&(b>>1)&0x55)return 0;
    const double *v=x+k+4*j;
    for(int lane=0;lane<4;lane++){
     int code=(b>>(2*lane))&3;
     dot+=(code-1)*v[lane];
    }
   }
   acc+=scale*dot;
  }
  REQUIRE(isfinite(acc));y[row]=acc;
 }
 return 1;
}
/* Activation and weighted reduction are lane independent. Keep expert order. */
__attribute__((target("avx2")))
static void activate118(double *v,unsigned len){
 for(unsigned i=0;i<len;i+=4){
  __m256d a=_mm256_max_pd(_mm256_loadu_pd(v+i),_mm256_setzero_pd());
  _mm256_storeu_pd(v+i,_mm256_mul_pd(a,a));
 }
}
__attribute__((target("avx2")))
static void add118(double *dst,const double *src,double w){
 __m256d weight=_mm256_set1_pd(w);
 for(unsigned i=0;i<D;i+=4)
  _mm256_storeu_pd(dst+i,_mm256_add_pd(_mm256_loadu_pd(dst+i),_mm256_mul_pd(weight,_mm256_loadu_pd(src+i))));
}
static void relu118(double *h,unsigned inner){
 if(accelerated)activate118(h,inner);
 else for(unsigned i=0;i<inner;i++)h[i]=h[i]>0?h[i]*h[i]:0;
}
static void reduce118(double *dst,const double *src,double w){
 if(accelerated)add118(dst,src,w);
 else for(unsigned i=0;i<D;i++)dst[i]+=w*src[i];
}
static int branch(const unsigned char *base,const Tensor *up,const Tensor *down,
                  unsigned e,unsigned inner,const double *input,double *result,double weight){
 double h[SHARED],out[D];
 if(inner==INNER)warm123(base,down,e,budget123(team114,1,entries119!=0));
 REQUIRE(inner<=SHARED&&projection116(0,base,up,e,inner,D,input,h));
 relu118(h,inner);
 REQUIRE(projection116(0,base,down,e,D,inner,h,out));
 reduce118(result,out,weight);
 return 1;
}
/* One barrier for all seven independent expert branches. Avoid nested dispatch.
   Shared expert costs about twice a routed expert. Lane 0 takes it first. */
typedef struct {
 const unsigned char *p;const Tensor *t;const double *x;const unsigned *ids;
 int offload;
 double partial[ROUTES+1][D];
} Experts116;
static int enqueue127(const Tensor *,const double *);
static int finish127(Experts116 *);
static int experts116(void *ptr,unsigned lane,unsigned n){
 Experts116 *m=ptr;
 if(m->offload){
  for(unsigned i=lane;i<ROUTES;i+=n)
   REQUIRE(branch(m->p,m->t+4,m->t+5,m->ids[i],INNER,m->x,m->partial[i+1],1));
  return 1;
 }
 if(!lane)REQUIRE(branch(m->p,m->t+3,m->t+2,0,SHARED,m->x,m->partial[0],1));
 static const unsigned assignment[4][ROUTES]={{0,0,0,0,0,0},{1,1,0,1,0,1},{1,2,0,1,2,1},{1,2,3,1,2,3}};
 for(unsigned i=0;i<ROUTES;i++)if(assignment[n-1][i]==lane){
  for(unsigned j=i+1;j<ROUTES;j++)if(assignment[n-1][j]==lane){
   warm123(m->p,m->t+4,m->ids[j],budget123(n,1,entries119!=0));break;
  }
  REQUIRE(branch(m->p,m->t+4,m->t+5,m->ids[i],INNER,m->x,m->partial[i+1],1));
 }
 return 1;
}
static int choose118(const unsigned char *p,const Tensor *t,const double *x,unsigned *ids,double *weights){
 REQUIRE(t[0].type==0&&t[0].size==4*EXPERTS&&t[1].type==0&&t[1].size==4*D*EXPERTS);
 REQUIRE(t[4].dim[2]==EXPERTS&&t[5].dim[2]==EXPERTS);
 double prob[EXPERTS],rank[EXPERTS],mass=0,scores[EXPERTS];
 gate123(p+t[1].off,x,scores);

 for(unsigned e=0;e<EXPERTS;e++){
  double z=scores[e];
  prob[e]=1/(1+exp(-z));rank[e]=prob[e]+f32(p+t[0].off,e);
  REQUIRE(isfinite(rank[e]));
 }
 for(unsigned i=0;i<ROUTES;i++){
  unsigned best=0;
  for(unsigned e=1;e<EXPERTS;e++)if(rank[e]>rank[best])best=e;
  ids[i]=best;rank[best]=-INFINITY;mass+=prob[best];
 }
 REQUIRE(mass>0);
 for(unsigned i=0;i<ROUTES;i++)weights[i]=2.5*prob[ids[i]]/mass;
 return 1;
}
static int route117(const unsigned char *p,const Tensor *t,const double *x,double *result,unsigned *ids,int split){
 double weights[ROUTES];
 REQUIRE(choose118(p,t,x,ids,weights));
 unsigned n=split?team114:1;
 for(unsigned i=0;i<(n>1?n-1:1);i++)warm123(p,t+4,ids[i],budget123(n,1,entries119!=0));
 Experts116 m={.p=p,.t=t,.x=x,.ids=ids};
 m.offload=split&&enqueue127(t,x);
 REQUIRE((split?parallel114(experts116,&m):experts116(&m,0,1)));
 if(m.offload)REQUIRE(finish127(&m));
 memcpy(result,m.partial[0],D*sizeof(double));
 for(unsigned i=0;i<ROUTES;i++){
  reduce118(result,m.partial[i+1],weights[i]);
 }
 return 1;
}
static int route110(const unsigned char *p,const Tensor *t,const double *x,double *result,unsigned *ids){
 return route117(p,t,x,result,ids,1);
}
static int execute108(const unsigned char *p,const Tensor *tab,unsigned token){
 const char *names[]={"blk.1.exp_probs_b.bias","blk.1.ffn_gate_inp.weight","blk.1.ffn_down_shexp.weight",
 "blk.1.ffn_up_shexp.weight","blk.1.ffn_up_exps.weight","blk.1.ffn_down_exps.weight","blk.1.attn_norm.weight"};
 const Tensor *t=tab+10;
 for(int i=0;i<7;i++)REQUIRE(!strcmp(t[i].name,names[i]));
 REQUIRE(token<131072&&t[0].type==0&&t[0].size==4*EXPERTS&&t[1].type==0&&t[1].size==4*D*EXPERTS);
 REQUIRE(t[6].type==0&&t[6].size==4*D&&t[4].dim[2]==EXPERTS&&t[5].dim[2]==EXPERTS);
 double x[D],result[D]={0},ss=0;
 unsigned ids[ROUTES];
 for(unsigned i=0;i<D;i++){
  const unsigned char *b=p+tab->off+((size_t)token*D+i)/32*34;
  x[i]=fp16(b)*(int8_t)b[2+i%32];ss+=x[i]*x[i];
 }
 double rms=sqrt(ss/D+1e-5);
 for(unsigned i=0;i<D;i++)x[i]*=f32(p+t[6].off,i)/rms;
 REQUIRE(route110(p,t,x,result,ids));
 double score=0,sq=0;
 for(unsigned i=0;i<D;i++){score+=result[i]*(1+i%17);sq+=result[i]*result[i];}
 REQUIRE(isfinite(score)&&isfinite(sq)&&sq>0);
#ifdef TRIA_COMPARE
 REQUIRE(fwrite(result,sizeof(double),D,stdout)==D);
#else
 printf("{\"token\":%u,\"experts\":[",token);
 for(unsigned i=0;i<ROUTES;i++)printf("%s%u",i?",":"",ids[i]);
 printf("],\"score\":%.15g,\"l2\":%.15g}",score,sqrt(sq));
#endif
 return 1;
}