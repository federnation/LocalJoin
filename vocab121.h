/* Absolute error envelope for Q8 screening only. Each product path
   has fewer than 100 FP32 roundings including conversion, four terms
   per lane and 84 block accumulations. 32e-6 exceeds gamma(100)
   plus FP64 reduction error. Half scales are exactly representable.
   The additive floor covers subnormals, including flush-to-zero. */
typedef struct {float f[D];double envelope[D/32];int safe;} Screen121;
static void prepare121(Screen121 *s,const double *x){
 s->safe=0;
 for(unsigned j=0;j<D;j+=32){
  double mass=0;
  for(unsigned k=j;k<j+32;k++){
   if(!isfinite(x[k])||fabs(x[k])>1e12)return;
   mass+=fabs(x[k]);s->f[k]=(float)x[k];
  }
  s->envelope[j/32]=mass*(128.*.000032);
 }
 s->safe=1;
}
__attribute__((target("avx2")))
static inline double upper121(const unsigned char *b,const Screen121 *s){
 __m256 sum=_mm256_setzero_ps();
 double error=1e-20;
 for(int j=0;j<D;j+=32,b+=34){
  double scale=fp16(b);
  error+=fabs(scale)*s->envelope[j/32];
  __m256 t=_mm256_setzero_ps();
  for(int k=0;k<32;k+=8){
   __m128i q=_mm_loadl_epi64((const __m128i *)(b+2+k));
   __m256 w=_mm256_cvtepi32_ps(_mm256_cvtepi8_epi32(q));
   t=_mm256_add_ps(t,_mm256_mul_ps(w,_mm256_loadu_ps(s->f+j+k)));
  }
  sum=_mm256_add_ps(sum,_mm256_mul_ps(t,_mm256_set1_ps((float)scale)));
 }
 float z[8];_mm256_storeu_ps(z,sum);
 double total=0;for(int k=0;k<8;k++)total+=z[k];
 return total+error;
}