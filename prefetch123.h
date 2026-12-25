/* Warm only confirmed routes. The per-lane budget falls as concurrent
   lanes or vectors increase. No speculative route state is retained. */
static unsigned budget123(unsigned lanes123,unsigned vectors,int cached){
 if(!accelerated||!lanes123||lanes123>4||!vectors||vectors>4)return 0;
 return (cached?64u:128u)/(lanes123*vectors);
}
static unsigned warm123(const unsigned char *p,const Tensor *w,unsigned id,unsigned lines){
 const size_t span=(size_t)INNER*(D/64)*18;
 if(!lines||lines>128||id>=EXPERTS||w->type!=42||w->rank!=3||w->dim[2]!=EXPERTS||
    !((w->dim[0]==D&&w->dim[1]==INNER)||(w->dim[0]==INNER&&w->dim[1]==D))||
    w->size!=span*EXPERTS||w->off>SIZE108-DATA108-w->size)return 0;
 const unsigned char *q=p+w->off+span*id;
 for(unsigned i=0;i<lines;i++)__builtin_prefetch(q+64*i,0,2);
 return lines;
}
/* Interleave four independent router rows. Preserve the original
   left-to-right IEEE double accumulation for every logit. */
static void gate123(const unsigned char *p,const double *x,double *z){
 for(unsigned e=0;e<EXPERTS;e+=4){
  double a=0,b=0,c=0,d=0;
  const unsigned char *q=p+4*D*e;
  for(unsigned i=0;i<D;i++){
   double v=x[i];
   a+=v*f32(q,i);b+=v*f32(q,D+i);
   c+=v*f32(q,2*D+i);d+=v*f32(q,3*D+i);
  }
  z[e]=a;z[e+1]=b;z[e+2]=c;z[e+3]=d;
 }
}