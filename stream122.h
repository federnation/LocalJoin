/* Four independent packed ternary rows reuse one input stream.
   Keep the two accumulator chains and pairwise reduction of pair119.
   No padding, unpacked model or reads beyond the final row. */
__attribute__((target("avx2,fma"),optimize("fp-contract=off")))
static int stream122(const unsigned char *q,unsigned rows,unsigned cols,const double *x,double *y){
 const size_t stride=cols/64*18;
 for(;rows>=4;rows-=4,y+=4,q+=4*stride){
  __m256d sums=_mm256_setzero_pd();
  const unsigned char *p=q;
  for(unsigned k=0;k<cols;k+=64,p+=18){
   __m256d a0=_mm256_setzero_pd(),a1=a0,a2=a0,a3=a0;
   __m256d b0=a0,b1=a0,b2=a0,b3=a0;
   for(unsigned j=0;j<16;j+=2){
    __m256d u=_mm256_loadu_pd(x+k+4*j),v=_mm256_loadu_pd(x+k+4*j+4);
    a0=_mm256_fmadd_pd(u,_mm256_loadu_pd(lanes[p[0*stride+j+2]]),a0);
    b0=_mm256_fmadd_pd(v,_mm256_loadu_pd(lanes[p[0*stride+j+3]]),b0);
    a1=_mm256_fmadd_pd(u,_mm256_loadu_pd(lanes[p[1*stride+j+2]]),a1);
    b1=_mm256_fmadd_pd(v,_mm256_loadu_pd(lanes[p[1*stride+j+3]]),b1);
    a2=_mm256_fmadd_pd(u,_mm256_loadu_pd(lanes[p[2*stride+j+2]]),a2);
    b2=_mm256_fmadd_pd(v,_mm256_loadu_pd(lanes[p[2*stride+j+3]]),b2);
    a3=_mm256_fmadd_pd(u,_mm256_loadu_pd(lanes[p[3*stride+j+2]]),a3);
    b3=_mm256_fmadd_pd(v,_mm256_loadu_pd(lanes[p[3*stride+j+3]]),b3);
   }
   __m256d lo=_mm256_hadd_pd(_mm256_add_pd(a0,b0),_mm256_add_pd(a1,b1));
   __m256d hi=_mm256_hadd_pd(_mm256_add_pd(a2,b2),_mm256_add_pd(a3,b3));
   __m256d dot=_mm256_add_pd(_mm256_permute2f128_pd(lo,hi,0x20),_mm256_permute2f128_pd(lo,hi,0x31));
   __m256d scale=_mm256_setr_pd(fp16(p),fp16(p+stride),fp16(p+2*stride),fp16(p+3*stride));
   sums=_mm256_add_pd(sums,_mm256_mul_pd(dot,scale));
  }
  _mm256_storeu_pd(y,sums);
  for(unsigned i=0;i<4;i++)REQUIRE(isfinite(y[i]));
 }
 return !rows||pair119(q,rows,cols,x,y);
}