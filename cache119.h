/* Model-local immutable shared expert tiles. Only built after hash verification.
   No user tokens, router history or hidden state enter these allocations. */
enum { MATRICES119=46 };
typedef struct {float scale[4];unsigned char code[16][4];} Tile119;
typedef struct {const unsigned char *key;Tile119 *tiles;} Entry119;
static Entry119 table119[MATRICES119];
static size_t bytes119;
static unsigned entries119;
static void release119(void){
 for(unsigned i=0;i<entries119;i++)free(table119[i].tiles);
 memset(table119,0,sizeof table119);entries119=0;bytes119=0;
}
static int pack119(const unsigned char *q,unsigned rows,unsigned cols,Tile119 *dst){
 REQUIRE(rows&&!(rows%4)&&cols&&!(cols%64));
 for(unsigned r=0;r<rows;r+=4)for(unsigned k=0;k<cols/64;k++,dst++){
  for(unsigned i=0;i<4;i++){
   const unsigned char *b=q+((size_t)(r+i)*(cols/64)+k)*18;
   dst->scale[i]=(float)fp16(b);REQUIRE(isfinite(dst->scale[i]));
   for(unsigned j=0;j<16;j++){
    unsigned code=b[2+j];REQUIRE(!(code&(code>>1)&0x55));
    dst->code[j][i]=code;
   }
  }
 }
 return 1;
}
static int prepare119(const unsigned char *p,const Tensor *t){
 const char *opt=getenv("TRIA_CACHE");
 if(!accelerated||!__builtin_cpu_supports("fma")||(opt&&!strcmp(opt,"0")))return 1;
 for(unsigned i=0;i<COUNT;i++){
  const Tensor *w=t+i;
  int up=strstr(w->name,".ffn_up_shexp.weight")!=NULL;
  if(!up&&!strstr(w->name,".ffn_down_shexp.weight"))continue;
  unsigned rows=up?SHARED:D,cols=up?D:SHARED;
  REQUIRE(entries119<MATRICES119&&w->rank==2&&w->type==42&&w->dim[0]==cols&&w->dim[1]==rows);
  REQUIRE(w->size==(size_t)rows*(cols/64)*18);
  size_t len=(size_t)(rows/4)*(cols/64)*sizeof(Tile119);
  Tile119 *dst=malloc(len);
  if(!dst){release119();return 1;}
  table119[entries119++]=(Entry119){p+w->off,dst};bytes119+=len;
  REQUIRE(pack119(p+w->off,rows,cols,dst));
 }
 return entries119==MATRICES119;
}
static const Tile119 *find119(const unsigned char *q){
 for(unsigned i=0;i<entries119;i++)if(table119[i].key==q)return table119[i].tiles;
 return NULL;
}
/* Ternary multipliers are exactly -1, 0 or 1. Keep the two original
   accumulation chains and the same final pairwise sum. */
__attribute__((target("avx2,fma"),optimize("fp-contract=off")))
static int cached119(const Tile119 *p,unsigned rows,unsigned cols,const double *x,double *y){
 for(unsigned r=0;r<rows;r+=4){
  double sum[4]={0};
  for(unsigned k=0;k<cols;k+=64,p++){
   __m256d a[4],b[4];
   for(int i=0;i<4;i++)a[i]=b[i]=_mm256_setzero_pd();
   for(int j=0;j<16;j+=2){
    __m256d u=_mm256_loadu_pd(x+k+4*j),v=_mm256_loadu_pd(x+k+4*j+4);
    for(int i=0;i<4;i++){
     a[i]=_mm256_fmadd_pd(u,_mm256_loadu_pd(lanes[p->code[j][i]]),a[i]);
     b[i]=_mm256_fmadd_pd(v,_mm256_loadu_pd(lanes[p->code[j+1][i]]),b[i]);
    }
   }
   for(int i=0;i<4;i++){
    double z[4];_mm256_storeu_pd(z,_mm256_add_pd(a[i],b[i]));
    sum[i]+=p->scale[i]*((z[0]+z[1])+(z[2]+z[3]));
   }
  }
  for(int i=0;i<4;i++){REQUIRE(isfinite(sum[i]));y[r+i]=sum[i];}
 }
 return 1;
}
