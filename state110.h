/* Single bounded sequence, layer-major. Each layer owns its history for all five positions. */
enum { N110=5, NC=6144, WIDTH=4096, HEADS110=64, STATE=128 };
typedef struct {
 double delay[NC][3],memory[WIDTH][STATE];
} State110;
typedef struct {
 State110 s;
 History109 h;
 double hidden[N110][D],input[D],y[D],proj[10304],mix[NC],gated[WIDTH];
} Batch110;
static double silu110(double x){return x/(1+exp(-x));}
static double positive110(double x){return fmax(x,0)+log1p(exp(-fabs(x)));}
static double conv110(double *delay,const unsigned char *w,double x,double bias){
 double a=bias+f32(w,3)*x;
 for(int k=0;k<3;k++)a+=delay[k]*f32(w,k);
 delay[0]=delay[1];delay[1]=delay[2];delay[2]=x;
 return silu110(a);
}
static double step110(double *state,double decay,double dt,double x,double skip,const double *b,const double *c){
 double value=skip*x;
 for(int j=0;j<STATE;j++){
  state[j]=decay*state[j]+dt*x*b[j];
  value+=state[j]*c[j];
 }
 return value;
}
static int scan110(const unsigned char *p,const Tensor *w,Batch110 *a){
 REQUIRE(w[0].size==256&&w[1].size==256&&w[2].size==4*NC&&w[3].size==16*NC&&w[4].size==256&&w[6].size==4*WIDTH);
 for(int i=0;i<8;i++)if(i!=5&&i!=7)REQUIRE(w[i].type==0);
 REQUIRE(project(p,w+5,0,10304,D,a->input,a->proj));
 for(int i=0;i<NC;i++)
  a->mix[i]=conv110(a->s.delay[i],p+w[3].off+16*i,a->proj[WIDTH+i],f32(p+w[2].off,i));
 for(int h=0;h<HEADS110;h++){
  double dt=positive110(a->proj[WIDTH+NC+h]+f32(p+w[4].off,h));
  double decay=exp(dt*f32(p+w[0].off,h));
  REQUIRE(isfinite(dt)&&decay>=0&&decay<=1);
  const double *b=a->mix+WIDTH+(h/8)*STATE;
  for(int i=h*64;i<(h+1)*64;i++){
   double value=step110(a->s.memory[i],decay,dt,a->mix[i],f32(p+w[1].off,h),b,b+1024);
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
static int attention110(const unsigned char *p,const Tensor *t,Batch110 *a){
 double q[QDIM],k[KDIM],v[KDIM],y[QDIM];
 REQUIRE(project(p,t+2,0,QDIM,D,a->input,q)&&project(p,t,0,KDIM,D,a->input,k)&&project(p,t+3,0,KDIM,D,a->input,v));
 REQUIRE(attend109(&a->h,q,k,v,y));
 return project(p,t+1,0,D,QDIM,y,a->y);
}
static int sequence110(const unsigned char *p,const Tensor *tab,Batch110 *a){
 const unsigned *tok=prompt111;
 const char *ssm[]={"ssm_a","ssm_d","ssm_conv1d.bias","ssm_conv1d.weight","ssm_dt.bias","ssm_in.weight","ssm_norm.weight","ssm_out.weight","attn_norm.weight"};
 const char *moe[]={"exp_probs_b.bias","ffn_gate_inp.weight","ffn_down_shexp.weight","ffn_up_shexp.weight","ffn_up_exps.weight","ffn_down_exps.weight","attn_norm.weight"};
 const char *att[]={"attn_k.weight","attn_output.weight","attn_q.weight","attn_v.weight","attn_norm.weight"};
 unsigned stateCount=0,expertCount=0,attCount=0;
 for(unsigned pos=0;pos<N110;pos++)for(unsigned i=0;i<D;i++){
  const unsigned char *b=p+tab->off+((size_t)tok[pos]*D+i)/32*34;
  a->hidden[pos][i]=fp16(b)*(int8_t)b[2+i%32];
 }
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
  if(n==9){stateCount++;memset(&a->s,0,sizeof(a->s));}
  else if(n==5){attCount++;memset(&a->h,0,sizeof(a->h));}
  else expertCount++;
  REQUIRE(w[n-1].type==0&&w[n-1].size==4*D);
  double norm=0,score=0;
  for(int pos=0;pos<N110;pos++){
   double *v=a->hidden[pos],ss=0;
   for(int i=0;i<D;i++)ss+=v[i]*v[i];
   for(int i=0;i<D;i++)a->input[i]=v[i]*f32(p+w[n-1].off,i)/sqrt(ss/D+1e-5);
   if(n==9){REQUIRE(scan110(p,w,a));}
   else if(n==5){REQUIRE(attention110(p,w,a));}
   else {unsigned ids[ROUTES];REQUIRE(route110(p,w,a->input,a->y,ids));}
   for(int i=0;i<D;i++){
    v[i]+=a->y[i];norm+=v[i]*v[i];score+=v[i]*(1+(pos*D+i)%17);
   }
#ifdef TRIA_COMPARE
   REQUIRE(fwrite(v,sizeof(double),D,stdout)==D);
#endif
  }
  REQUIRE(isfinite(norm)&&isfinite(score)&&norm>0);
#ifndef TRIA_COMPARE
  printf("%s[%.16g,%.16g]",layer?",":"",sqrt(norm),score);
#endif
 }
 return stateCount==23&&expertCount==23&&attCount==6;
}