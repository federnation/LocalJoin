/* Local prompt lookup with greedy verification. The suffix contains the
   already confirmed current token. Never inspect positions past n. */
enum { DRAFT120=3 };
static unsigned propose120(const unsigned *ids,unsigned n,unsigned cap,unsigned *out){
 if(n<6||n>SLOTS||!cap||cap>DRAFT120)return 0;
 unsigned best=4,at=0;
 for(unsigned end=n-1;end>=5;end--){
  if(ids[end-1]!=ids[n-1])continue;
  unsigned hit=1;
  while(hit<end&&hit<24&&ids[end-hit-1]==ids[n-hit-1])hit++;
  if(hit>best){best=hit;at=end;if(hit==24)break;}
 }
 if(!at)return 0;
 unsigned j=0;
 for(;j<cap;j++){
  unsigned token=ids[at+j%(n-at)];
  if(token<1000||token>=VOCAB111)break;
  out[j]=token;
 }
 return j;
}
/* Auto requires two prior examples of the same continuation after
   the same eight-token suffix. Both examples must end inside the prefix. */
static unsigned auto120(const unsigned *ids,unsigned n,unsigned cap,unsigned *out){
 if(n<10)return 0;
 unsigned got=propose120(ids,n,cap,out);
 if(!got)return 0;
 unsigned votes=0;
 for(unsigned e=8;e+got<=n;e++){
  if(ids[e-1]!=ids[n-1]||memcmp(ids+e-8,ids+n-8,8*sizeof(unsigned)))continue;
  if(memcmp(ids+e,out,got*sizeof(unsigned)))return 0;
  if(++votes==2)return got;
 }
 return 0;
}
/* The attention store only appends. Rewinding the six lengths hides
   speculative positions. Recurrent state is overwritten, so snapshot it. */
typedef struct {State110 s[23];unsigned lengths[6];} Save120;
static void capture120(Save120 *save,const Request112 *r){
 memcpy(save->s,r->s,sizeof save->s);
 for(int i=0;i<6;i++)save->lengths[i]=r->h[i].count;
}
static void restore120(Request112 *r,const Save120 *save){
 memcpy(r->s,save->s,sizeof save->s);
 for(int i=0;i<6;i++)r->h[i].count=save->lengths[i];
}
typedef struct {
 const unsigned char *weights;
 unsigned width;
 double x[4][D];
 Choice111 best[MAX_THREADS114][4];
} Verify120;
/* Share the Q8 conversion across candidate positions. Each dot product
   retains the same lane order as score116, including the final reduction. */
__attribute__((target("avx2"),always_inline))
static inline int score120(Verify120 *m,unsigned lane,unsigned n,unsigned width){
 unsigned start=VOCAB111*lane/n,end=VOCAB111*(lane+1)/n;
 Choice111 *best=m->best[lane];
 for(unsigned i=0;i<width;i++)best[i]=(Choice111){-1,-INFINITY};
 const unsigned char *b=m->weights+(size_t)start*(D/32)*34;
 for(unsigned token=start;token<end;token++){
  __m256d sum[4];
  for(unsigned i=0;i<width;i++)sum[i]=_mm256_setzero_pd();
  for(int j=0;j<D;j+=32,b+=34){
   __m256d a[4],c[4];
   for(unsigned i=0;i<width;i++)a[i]=c[i]=_mm256_setzero_pd();
   for(int k=0;k<32;k+=8){
    __m128i v=_mm_loadl_epi64((const __m128i *)(b+2+k));
    __m256d lo=_mm256_cvtepi32_pd(_mm_cvtepi8_epi32(v));
    __m256d hi=_mm256_cvtepi32_pd(_mm_cvtepi8_epi32(_mm_srli_si128(v,4)));
    for(unsigned i=0;i<width;i++){
     a[i]=_mm256_add_pd(a[i],_mm256_mul_pd(lo,_mm256_loadu_pd(m->x[i]+j+k)));
     c[i]=_mm256_add_pd(c[i],_mm256_mul_pd(hi,_mm256_loadu_pd(m->x[i]+j+k+4)));
    }
   }
   __m256d scale=_mm256_set1_pd(fp16(b));
   for(unsigned i=0;i<width;i++)
    sum[i]=_mm256_add_pd(sum[i],_mm256_mul_pd(scale,_mm256_add_pd(a[i],c[i])));
  }
  for(unsigned i=0;i<width;i++){
   double z[4];_mm256_storeu_pd(z,sum[i]);
   double value=(z[0]+z[1])+(z[2]+z[3]);
   REQUIRE(isfinite(value));
   if(value>best[i].logit)best[i]=(Choice111){(int)token,value};
  }
 }
 return 1;
}
__attribute__((target("avx2")))
static int stripe120(void *ptr,unsigned lane,unsigned n){
 Verify120 *m=ptr;
 if(m->width==4)return score120(m,lane,n,4);
 if(m->width==3)return score120(m,lane,n,3);
 return score120(m,lane,n,2);
}
static int verify120(const unsigned char *p,const Tensor *tab,Block117 *batch,unsigned count,unsigned *result){
 REQUIRE(accelerated&&count>=2&&count<=4);
 const Tensor *norm=tab+COUNT-2,*w=tab+COUNT-1;
 /* head112 already validated both tensors when obtaining the first token. */
 Verify120 m;m.width=count;m.weights=p+w->off;
 for(unsigned i=0;i<count;i++){
  const double *v=batch->f[i].v;
  double ss=0;
  for(int j=0;j<D;j++)ss+=v[j]*v[j];
  REQUIRE(isfinite(ss)&&ss>0);
  for(int j=0;j<D;j++)m.x[i][j]=v[j]*f32(p+norm->off,j)/sqrt(ss/D+1e-5);
 }
 REQUIRE(parallel114(stripe120,&m));
 for(unsigned i=0;i<count;i++){
  Choice111 top=m.best[0][i];
  for(unsigned j=1;j<team114;j++)if(m.best[j][i].logit>top.logit)top=m.best[j][i];
  REQUIRE(top.id>=0&&top.id<VOCAB111);result[i]=(unsigned)top.id;
 }
 return 1;
}
/* Per-generation feedback. A wrong first guess costs a full replay.
   Keep the same two-replay budget even on very long completions. */
typedef struct {unsigned width,cool,misses;} Policy121;
static void feedback121(Policy121 *p,unsigned draft,unsigned hit){
 if(hit==draft){
  if(p->width<DRAFT120)p->width++;
 }else{
  p->misses++;
  p->width=hit?hit:1;
  p->cool=hit?4:24;
 }
}