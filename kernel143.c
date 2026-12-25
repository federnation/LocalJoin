/* Standalone numeric regression. No weights needed. */
#define main worker_main
#include "loader143.c"
#undef main
#include <assert.h>
/* RC117 sequence for checking the new parallel state updates. */
static int step117(State110 *s,const unsigned char *p,const Tensor *w,Frame117 *a){
 REQUIRE(w[0].size==256&&w[1].size==256&&w[2].size==4*NC&&w[3].size==16*NC&&w[4].size==256&&w[6].size==4*WIDTH);
 for(int i=0;i<8;i++)if(i!=5&&i!=7)REQUIRE(w[i].type==0);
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
 return 1;
}


static void stateTest118(void){
 double peak=0;
 Block117 *m=calloc(1,sizeof *m);
 State110 *ref=calloc(1,sizeof *ref),*actual=calloc(1,sizeof *actual);
 Frame117 *f=calloc(1,sizeof *f);
 Tensor weights[8]={0};
 unsigned sizes[8]={64,64,NC,4*NC,64,0,WIDTH,0};
 size_t total=0;
 for(unsigned i=0;i<8;i++){
  weights[i].off=total;weights[i].size=sizes[i]*sizeof(float);total+=weights[i].size;
 }
 float *params=calloc(1,total);assert(m&&ref&&actual&&f&&params);
 for(size_t i=0;i<total/sizeof(float);i++)params[i]=i<64?-0.25f:(float)(sin(i*.1)*0.4);
 m->w=weights;m->p=(unsigned char *)params;
 for(unsigned lanes=1;lanes<=4;lanes++){
  pthread_mutex_lock(&lock114);team114=lanes;pthread_mutex_unlock(&lock114);
  m->count=2*lanes;
  for(unsigned i=0;i<m->count;i++)for(unsigned j=0;j<10304;j++)m->f[i].proj[j]=cos(j*0.16+i);
  assert(step118(actual,m));
  for(unsigned i=0;i<m->count;i++){
   memcpy(f->proj,m->f[i].proj,sizeof f->proj);
   assert(step117(ref,m->p,weights,f));
   /* Compare normalized doubles within rounding tolerance. The state
      and convolution delay buffers must still match byte for byte. */
   for(unsigned j=0;j<WIDTH;j++){
    double diff=fabs(f->gated[j]-m->f[i].gated[j]);
    assert(diff<=1e-12);
    if(diff>peak)peak=diff;
   }
  }
  assert(!memcmp(ref,actual,sizeof *ref));
 }
 free(params);free(m);free(ref);free(actual);free(f);
 printf("PASS state and convolution identical on 1..4 threads, max normalized error %.15g (limit 1e-12)\n",peak);
}
#include <time.h>
static void screen_test121(void){
 enum {rows=4096,stride=D/32*34};
 unsigned char *matrix=malloc(rows*stride);assert(matrix);
 Screen121 s;double x[D];
 for(int i=0;i<D;i++)x[i]=(rand()%8193-4096)/1234.;
 for(int i=0;i<rows*stride;i+=34){
  matrix[i]=rand();matrix[i+1]=(rand()%124)|(rand()%2<<7);
  for(int j=2;j<34;j++)matrix[i+j]=rand();
 }
 prepare121(&s,x);assert(s.safe);
 for(int i=0;i<rows;i++){
  unsigned char *b=matrix+i*stride;
  assert(upper121(b,&s)>=score116(b,x));
 }
 unsigned ref=0,exact=0;double best=-INFINITY;
 for(int pass=0;pass<2;pass++){
  clock_t start=clock();
  for(int j=0;j<20;j++){
   double high=-INFINITY;unsigned winner=0;
   for(int i=0;i<rows;i++){
    unsigned char *b=matrix+i*stride;
    if(pass&&upper121(b,&s)<high)continue;
    double v=score116(b,x);if(pass)exact++;
    if(v>high){high=v;winner=i;}
   }
   if(!pass){best=high;ref=winner;}
   assert(high==best&&winner==ref);
  }
  printf("PASS Q8 %s 81920 rows %.2f ms\n",pass?"guarded":"exact",1000.*(clock()-start)/CLOCKS_PER_SEC);
 }
 assert(exact>0&&exact<rows*20);
 printf("PASS %u exact rescored of 81920\n",exact);
 memcpy(matrix,matrix+ref*stride,stride);
 assert(!(upper121(matrix,&s)<best)&&score116(matrix,x)==best);
 matrix[0]=255;matrix[1]=127;assert(!isfinite(upper121(matrix,&s)));
 x[0]=1e15;prepare121(&s,x);assert(!s.safe);
 x[0]=NAN;prepare121(&s,x);assert(!s.safe);
 free(matrix);
}
static void policytest140(void){
 Schedule124 s={.prev={1,0,0,0,8}};
 unsigned active=4;
 for(unsigned i=1;i<=8;i++){
  Sample124 t={1+i,.5*i,0,i*8,8};
  active=decide124(&s,t,active,4);
  assert(active==(i<6?4-i/2:1));
 }
 assert(decide124(&s,(Sample124){9.1,4,0,64,8},1,4)==1);
 double cpu=4;
 for(unsigned i=1;i<=12;i++){
  cpu+=active;
  active=decide124(&s,(Sample124){9+i,cpu,i*4,64+i*8,8},active,3);
  assert(active==(i<6?1+i/3:3));
 }
 for(int i=1;i<=8;i++){
  cpu+=3;
  assert(decide124(&s,(Sample124){21+i,cpu,0,0,0},3,4)==3);
 }
 assert(decide124(&s,(Sample124){0},3,4)==3);
 assert(!s.busy&&!s.free);
 s=(Schedule124){.prev={1,0,0,0,8}};
 for(int i=1;i<=12;i++){
  unsigned k=i/2;
  assert(decide124(&s,(Sample124){1+i,i*2,4*k,i*8,8},2,4)==2);
 }
 puts("PASS adaptive CPU contention, hysteresis, recovery, caps, absent metrics and counter reset");
}
#ifdef _WIN32
/* Explicit hardware qualification only. No weights or user prompts. */
static void shared_test140(void){
 size_t len=BLOCKS127*18;
 unsigned char *buf=malloc(2*len);assert(buf);
 unsigned seed=33417;
 for(size_t off=0;off<2*len;off+=18){
  buf[off]=(unsigned char)off;buf[off+1]=24+off%11;
  for(unsigned j=2;j<18;j++){
   unsigned b=0;
   for(unsigned k=0;k<4;k++){seed=seed*1664525u+1013904223u;b|=((seed>>8)%3)<<(2*k);}
   buf[off+j]=b;
  }
 }
 Tensor t[6]={0};
 t[3]=(Tensor){.type=42,.rank=2,.size=len,.dim={D,SHARED}};
 t[2]=(Tensor){.type=42,.rank=2,.size=len,.off=len,.dim={SHARED,D}};
 assert(open127());
 unsigned char orig=buf[2];buf[2]=255;assert(!pack127(buf,t+3,0,0));buf[2]=orig;
 assert(!pack127(buf,t+3,23,0));
 assert(pack127(buf,t+3,0,0)&&pack127(buf,t+2,0,1));
 double x[D],ref[D]={0},out[D];
 for(int i=0;i<D;i++)x[i]=sin(i*.1);
 assert(branch(buf,t+3,t+2,0,SHARED,x,ref,1));
 assert(submit127(0,x)&&read127(out));
 for(int i=0;i<D;i++)assert(ref[i]==out[i]);
 assert(!pending128&&!event128&&transfers128==1);
 for(int i=0;i<D;i++)assert(!input128[i]&&!output128[i]);
 assert(!read127(out));assert(!submit127(LAYERS127,x));
 Block117 *b=calloc(1,sizeof *b);assert(b);
 b->p=buf;b->w=t;map127[0]=t;enabled127=1;prefill129=1;
 const double *bad[]={x};assert(!submit129(0,bad,0)&&!submit129(0,bad,B117+1));
 for(unsigned width=2;width<=B117;width++){
  b->count=width;
  for(unsigned i=0;i<width;i++)for(unsigned j=0;j<D;j++)b->f[i].input[j]=sin(j*.1+i);
  assert(queue129(b));assert(!read127(out));assert(collect129(b));
  for(unsigned i=0;i<width;i++){
   double exact[D]={0};
   assert(branch(buf,t+3,t+2,0,SHARED,b->f[i].input,exact,1));
   for(unsigned j=0;j<D;j++)assert(b->partial[i][0][j]==exact[j]);
  }
  for(unsigned i=0;i<MAX129*D;i++)assert(!input128[i]&&!output128[i]);
 }
 assert(tiles129==7&&prompt129==35);
 /* Route zero uses the first matrix from each synthetic bank. */
 size_t bank=R138*18ull*EXPERTS;
 unsigned char *banks=calloc(1,2*bank);assert(banks);
 memcpy(banks,buf,2*len);memcpy(banks+bank,buf+len,R138*18);
 t[4]=(Tensor){.type=42,.rank=3,.size=bank,.dim={D,INNER,EXPERTS}};
 t[5]=(Tensor){.type=42,.rank=3,.size=bank,.off=bank,.dim={INNER,D,EXPERTS}};
 b->p=banks;
 assert(!packWeights138(banks,t+4,0,0,EXPERTS+1));
 for(unsigned i=0;i<8;i++)for(unsigned k=0;k<ROUTES;k++)b->ids[i][k]=(k+i%ROUTES)%ROUTES?1+i*ROUTES+k:0;
 for(unsigned width=2;width<=8;width++){
  balance139[0].pressure=0;b->count=width;assert(group118(b)&&queue129(b)&&collect129(b));
  if(width==2){assert(!b->route138[0]);continue;}
  assert(b->route138[0]==1&&b->n138[0]==width);
  for(unsigned i=0;i<width;i++){
   double ref138[D]={0};
   assert(branch(banks,t+4,t+5,0,INNER,b->f[i].input,ref138,1));
   for(unsigned j=0;j<D;j++)assert(b->partial[i][1+(ROUTES-i%ROUTES)%ROUTES][j]==ref138[j]);
  }
 }
 assert(routes138==33&&loads138==1&&checks138==1);
 seen138[0]=0;rout138[0][0]=NAN;assert(!accept138(b));reset138();
 assert(!hot138[0]&&!votes138[0][0]&&!rout138[0][0]);
 b->count=8;
 memcpy(banks+bank+R138*18,buf,R138*18);
 for(unsigned i=0;i<8;i++)for(unsigned k=0;k<ROUTES;k++)
  b->ids[i][k]=k<2?k:2+i*ROUTES+k;
 assert(group118(b));
 for(unsigned iter=0;iter<2;iter++){
  assert(queue129(b)&&collect129(b));
  balance139[0].pressure=0;
 }
 assert(dual139==1&&hot138[0]==1&&hot138[1]==2);
 for(unsigned id=0;id<2;id++)for(unsigned i=0;i<8;i++){
  double ref[D]={0};
  assert(branch(banks,t+4,t+5,id,INNER,b->f[i].input,ref,1));
  for(unsigned j=0;j<D;j++)assert(b->partial[i][id+1][j]==ref[j]);
 }
 assert(forecasts140&&hits140);
 unsigned packed140=loads138,verified140=checks138;
 turn140();memcpy(prior140,hot138,sizeof prior140);
 assert(!seen138[0]&&!votes138[0][0]&&hot138[0]&&hot138[1]&&trend140[0][0]);
 assert(queue129(b)&&collect129(b));
 assert(reused140==2&&loads138==packed140&&checks138==verified140+2);
 assert(!rin138[0][0]&&!rout138[1][0]);
 Balance139 *plan=balance139;
 plan->pressure=0;
 pressure139(plan,1,1,2);pressure139(plan,1,1,2);assert(plan->cool==8);
 for(unsigned n=0;n<8;n++){
  assert(select138(b,0));
  assert(!b->route138[1]&&!!b->route138[0]==(n>=4));
 }
 assert(holds139==8&&select138(b,0)&&b->route138[0]&&b->route138[1]);
 plan->age=18;votes138[0][2]=200;
 for(unsigned i=0;i<8;i++)b->ids[i][0]=2;
 assert(select138(b,0)&&evict139==1&&hot138[0]==3);
 votes138[0][3]=300;b->ids[0][0]=b->ids[1][0]=3;
 assert(select138(b,0)&&evict139==1);
 b->ids[0][0]=1;assert(!select138(b,0));
 reset138();assert(!plan->age&&!plan->cool&&!hot138[1]&&!seen138[1]);
 assert(!prior140[0]&&!trend140[0][0]&&!forecast140[0]);
 unsigned seq140[EXPERTS]={0};seq140[7]=8;
 predict140(0,seq140,8);assert(forecast140[0]==8);
 unsigned before140=hits140;predict140(0,seq140,8);assert(hits140==before140+1);
 seq140[7]=0;seq140[1]=8;
 for(unsigned i=0;i<5;i++)predict140(0,seq140,8);
 assert(forecast140[0]==2);clear115();assert(!trend140[0][1]&&!forecast140[0]);
 forecast140[0]=1;
 schedule141(banks,0);
 assert(!prefetch141.thread&&!attempted141[0]);
 unsigned evidence[EXPERTS]={0};evidence[0]=4;
 predict140(0,evidence,8);
 schedule141(banks,0);
 assert(!prefetch141.thread&&!attempted141[0]);
 evidence[0]=3;predict140(0,evidence,8);
 assert(!confirmations142[0]);
 evidence[0]=4;predict140(0,evidence,8);predict140(0,evidence,8);
 schedule141(banks,0);
 assert(prefetch141.thread);
 join141();
 assert(prefetch141.ready);
 for(unsigned i=0;i<8;i++)b->ids[i][0]=0;
 assert(group118(b)&&queue129(b));
 assert(prefetch141.uploading&&used141==1);
 assert(collect129(b)&&!prefetch141.uploading);
 assert(b->route138[0]==1);
 forecast140[0]=3;attempted141[0]=0;confirmations142[0]=REQUIRED_CONFIRMATIONS142;
 schedule141(banks,0);
 assert(prefetch141.thread);
 reset138();
 assert(!prefetch141.thread&&!prefetch141.ready&&!prefetch141.route&&!confirmations142[0]);
 puts("PASS confidence rejection, admission and session reset");
 puts("PASS asynchronous prefetch upload, exact routed result and reset join");
 puts("PASS predictive residency, reuse without uploads, revalidation, forecast shift and clear");
 puts("PASS dual routed experts, exact outputs, cooldown, recovery, bounded replacement and duplicate refusal");
 b->p=buf;free(banks);
 puts("PASS routed expert, admission, repeated slots, exact output, nonfinite rejection and reset");
 prefill129=0;assert(!queue129(b));free(b);
 puts("PASS Radeon prompt widths 2..8, all 35 vectors, bounds, staging and decode isolation");
 assert(clear127());assert(submit127(0,x)&&!submit127(0,x));drain128();
 assert(!pending128&&!event128);
 puts("PASS queued transfer reuse, drain and staging reset");
 Experts116 m={.p=buf,.t=t,.x=x};
 memset(out,0,sizeof out);assert(submit127(0,out));
 assert(memcmp(out,ref,sizeof ref)&&finish127(&m)&&reason127==4&&!device126);
 for(int i=0;i<D;i++)assert(ref[i]==m.partial[0][i]);
 free(buf);puts("PASS shared expert 2688 exact values, invalid weights, bounds, injected mismatch and CPU recovery");
}
static void gpu_test140(void){
 size_t len=(size_t)VOCAB111*84*34;
 unsigned char *m=malloc(len);assert(m);
 unsigned v=312743;
 for(size_t i=0;i<len;i+=34){
  m[i]=i%255;m[i+1]=24+(i%29);
  for(unsigned k=2;k<34;k++){
   v=v*1664525u+1013904223u;m[i+k]=v>>24;
  }
 }
 assert(start126(m));
 double x[D];
 for(int test=0;test<2;test++){
  for(unsigned k=0;k<D;k++)x[k]=test?sin(k*.1):0;
  unsigned id=0,ref=0;
  assert(run126(x,&id));
  for(unsigned r=0;r<VOCAB111;r++){
   assert(result126[r]==score116(m+(size_t)r*84*34,x));
   if(result126[r]>result126[ref])ref=r;
  }
  assert(id==ref&&scrub126());
 }
 free126();free(m);assert(!ready126&&!device126);
 puts("PASS Radeon FP64 all 131072 scores, ties, reset and release");
}
#endif
#ifdef _WIN32
#undef assert
#define assert(expr) do { if(!(expr)){printf("Matrix test failed at %d: %s\n",__LINE__,#expr);fflush(stdout);exit(3);} } while(0)
static void adaptiveMatrixTest140(void){
 reset133();
 Plan133 *s=&plans133[0][0][1][4];
 double trials[]={10,6,10,7,10,900};
 for(unsigned i=0;i<6;i++){assert(pick133(s)==(i&1));observe133(s,trials[i]);}
 assert(s->gpu&&tests133==6&&changes133==1);
 assert(!pick133(&plans133[1][0][1][4])&&!pick133(&plans133[0][1][1][4])&&!pick133(&plans133[0][0][8][4])&&!pick133(&plans133[0][0][1][2]));
 for(unsigned i=0;i<10;i++)observe133(s,7);
 observe133(s,70);observe133(s,7);assert(pick133(s));
 for(unsigned i=0;i<3;i++)observe133(s,17);
 assert(!s->step);
 for(unsigned i=0;i<6;i++)observe133(s,i&1?13:10);
 assert(!pick133(s)&&changes133==2);
 for(unsigned i=0;i<128;i++)observe133(s,10);
 assert(s->step==6&&s->probe&&pick133(s));
 observe133(s,9.8);assert(!s->probe&&!pick133(s));
 cache132=2;mode132=2;
 resume143(1);assert(retained143==1&&s->step==6&&!pick133(s));
 for(unsigned i=0;i<128;i++)observe133(s,10);
 assert(pick133(s));
 observe133(s,7);assert(pick133(s)&&s->challengerWins==1);
 observe133(s,7);assert(s->gpu&&!s->probe&&changes133==3);
 observe133(s,NAN);assert(s->locked&&!pick133(s));
 retained143=0;
 resume143(0);assert(!s->step&&!s->locked&&!retained143);
 cache132=mode132=0;
 puts("PASS sustained scheduler, confirmation, same-session reuse and cold reset");
 puts("PASS adaptive matrices median, phase, direction, width, threads, slowdown, deadband, invalid timer and reset");
}
static void matrixTest140(void){
 adaptiveMatrixTest140();
 assert(open127());enabled127=1;mode132=1;
 assert(allocate132());
 size_t up=18*UP132,len=up+18*DOWN132;
 unsigned char *p=malloc(len);Block117 *m=calloc(1,sizeof *m);
 assert(p&&m);
 unsigned seed=1213;
 for(size_t i=0;i<len;i+=18){
  p[i]=i%255;p[i+1]=24+i%11;
  for(unsigned j=2;j<18;j++){
   unsigned b=0;
   for(unsigned k=0;k<4;k++){seed=seed*1664525u+1013904223u;b|=((seed>>8)%3)<<(2*k);}
   p[i+j]=b;
  }
 }
 Tensor t[9]={0};
 t[5]=(Tensor){.type=42,.rank=2,.size=up,.dim={D,IN132}};
 t[7]=(Tensor){.type=42,.rank=2,.size=len-up,.off=up,.dim={WIDTH,D}};
 unsigned char orig=p[2];p[2]=255;assert(!pack132(p,t+5,0,0));p[2]=orig;
 assert(!pack132(p,t+5,23,0)&&!pack132(p,t+5,0,1));
 size_t tailByte=(size_t)prefix134(IN132)*(D/64)*18+2;
 unsigned char saved=p[tailByte];p[tailByte]=255;
 assert(!pack132(p,t+5,0,0));p[tailByte]=saved;
 assert(pack132(p,t+5,22,0)&&pack132(p,t+7,22,1));
 m->p=p;m->w=t;map132[22]=t;cache132=1;
 for(unsigned i=0;i<B117;i++){
  for(unsigned j=0;j<D;j++)m->f[i].input[j]=sin(j*.012+i);
  for(unsigned j=0;j<WIDTH;j++)m->f[i].gated[j]=cos(j*.021+i);
 }
 assert(!dispatch132(m));m->count=B117+1;assert(!dispatch132(m));
 for(m->out=0;m->out<=1;m->out++)for(m->count=1;m->count<=B117;m->count++){
  assert(dispatch132(m));assert(parallel114(matrix117,m));
  unsigned rows=m->out?D:IN132;
  for(unsigned i=0;i<m->count;i++)for(unsigned j=0;j<rows;j++)
   assert(out132[i*rows+j]==(m->out?m->f[i].y[j]:m->f[i].proj[j]));
 }
 assert(pairs135==32&&TOTAL132*20==260897280&&23*(UP132+DOWN132)*20==278208000);
 puts("PASS fused pairs, odd tails, compact upload and CPU-only row rejection");
 assert(passes132==72&&checks132==576&&overlaps134==16);
 assert(clean132());
 for(size_t j=0;j<B117*IN132;j++)assert(read134[j]==0&&out132[j]==0);
 puts("PASS parallel projections");
 History109 *hist=calloc(1,sizeof *hist);assert(hist);
 t[0]=(Tensor){.type=42,.rank=2,.size=KDIM*(D/64)*18,.dim={D,KDIM}};
 t[3]=t[0];t[3].off=t[0].size;
 t[2]=(Tensor){.type=42,.rank=2,.size=QDIM*(D/64)*18,.dim={D,QDIM}};
 t[1]=t[7];
 unsigned pos=TOTAL132+5*(AT137+PACKDOWN135);
 assert(!pack137(p,t+2,QDIM,D,ALL137));
 assert(pack137(p,t+2,QDIM,D,pos)&&pack137(p,t+1,D,QDIM,pos+AT137));
 map137[5]=t;
 m->out=0;m->count=2;hist->count=SLOTS-1;
 assert(!runProjection137(m,hist,6)&&!runProjection137(m,hist,0));
 hist->count=7;
 for(m->count=2;m->count<=B117;m->count++){
  m->out=0;assert(runProjection137(m,hist,0)&&hist->count==7);
  m->out=1;assert(runProjection137(m,hist,0)&&hist->count==7);
  for(unsigned i=0;i<m->count;i++){
   double ref[QDIM];
   assert(project(p,t+2,0,QDIM,D,m->f[i].input,ref));
   for(unsigned j=0;j<QDIM;j++)assert(ref[j]==m->f[i].proj[j]);
   assert(project(p,t+1,0,D,QDIM,m->f[i].gated,ref));
   for(unsigned j=0;j<D;j++)assert(ref[j]==m->f[i].y[j]);
   for(unsigned v=0;v<2;v++){
    assert(project(p,t+(v?3:0),0,KDIM,D,m->f[i].input,ref));
    for(unsigned j=0;j<KDIM;j++)assert(ref[j]==(v?hist->value:hist->key)[7+i][j]);
   }
  }
 }
 assert(projected137==70);
 free(hist);puts("PASS prefill projections, widths 2..8, exact query, key, value and output, unordered weights and history bounds");
 m->out=0;m->count=1;
 /* Change the reference stripe after packing to exercise whole-tile replay. */
 unsigned r=((passes132*37u)%(prefix134(IN132)/8))*8;
 memset(p+(size_t)r*(D/64)*18,0,(D/64)*18);
 assert(project132(m)&&reason132==3&&!kernel132&&!cache132&&m->f[0].proj[r]==0);
 for(unsigned i=0;i<4;i++)assert(!buf132[i]);
 free(m);free(p);drop127();enabled127=0;mode132=0;
 puts("PASS matrix projections both shapes widths 1..8, invalid weights, bounds, injected mismatch, CPU replay and release");
}
static void adaptiveTest140(void){
 assert(!eligible131(511,8)&&eligible131(512,4)&&!eligible131(1023,3)&&eligible131(1024,2));
 assert(!eligible131(2047,1)&&eligible131(2048,1)&&!eligible131(4097,1)&&!eligible131(4096,9));
 reset131();
 Schedule131 *s=&sched131[4][8];
 for(int i=0;i<3;i++){assert(!choose131(s));observe131(s,0,10,8,1024);}
 for(int i=0;i<3;i++){assert(choose131(s));observe131(s,1,11,8,1024);}
 assert(!s->active&&s->rest==96);
 for(int i=0;i<96;i++){assert(!choose131(s));observe131(s,0,10,8,1024);}
 for(int i=0;i<3;i++){assert(choose131(s));observe131(s,1,6,8,1024);}
 assert(s->active&&trials131==6&&holds131==96);
 assert(!choose131(&sched131[2][8])&&!choose131(&sched131[4][1]));
 for(int i=0;i<47;i++)assert(choose131(s));
 assert(!choose131(s));observe131(s,0,10,8,1024);
 for(int i=0;i<3;i++){assert(choose131(s));observe131(s,1,30,8,1024);}
 assert(!s->active&&s->rest==96);
 observe131(s,0,NAN,8,1024);assert(!s->samples&&!choose131(s));
 reset131();assert(!s->rest&&!trials131&&!holds131&&!cpu131);
 puts("PASS adaptive attention thresholds, slot isolation, trials, slowdown, cooldown, re-entry and request reset");
}
static void attentionTest140(void){
 adaptiveTest140();
 History109 *h=calloc(1,sizeof *h);assert(h);
 assert(open127()&&open130());
 for(unsigned t=0;t<SLOTS;t++)for(unsigned j=0;j<KDIM;j++){
  h->key[t][j]=sin(.07*t+.137*j);h->value[t][j]=cos(.1*t-.091*j);
 }
 for(unsigned i=0;i<B117;i++)for(unsigned j=0;j<QDIM;j++)tile130->q[i][j]=sin(.11*j+i);
 assert(!run130(h,6,1)&&!run130(h,0,9)&&!run130(h,0,0));
 assert(!close136(0,1e-8)&&!close136(NAN,NAN)&&!close136(0,INFINITY));
 double maxError136=0;
 unsigned long long bytesExpected136=0;
 unsigned lengths[]={128,512,1024,2048,4096,4094,4096};
 for(unsigned a=0;a<7;a++){
  unsigned n=lengths[a],width=a==5?3:a==6?1:8;
  h->count=n-width;
  if(a>=5)for(unsigned j=h->count;j<n;j++)h->value[j][3]+=a;
  unsigned layer=a<4?a:5;
  assert(run130(h,layer,width));
  double start=now126();assert(run130(h,layer,width));double gpu=now126()-start;
  start=now126();
  for(unsigned i=0;i<width;i++){
   double exact[QDIM];Heads116 job={h,tile130->q[i],exact};
   assert(parallel114(heads116,&job));
   for(unsigned j=0;j<QDIM;j++){
    assert(close136(exact[j],tile130->y[i][j]));
    maxError136=fmax(maxError136,fabs(exact[j]-tile130->y[i][j]));
   }
   h->count++;
  }
  bytesExpected136+=2ULL*16*width*QHEADS*n;assert(bytes136==bytesExpected136);printf("PASS attention tile %u width %u CPU %.3f ms GPU+host %.3f ms\n",n,width,now126()-start,gpu);
 }
 assert(!run130(h,5,1));
 unsigned rollbackLengths[6]={124,124,124,124,124,124};
 rewind130(rollbackLengths);assert(synced130[0]==124&&synced130[5]==124&&synced130[4]==0);
 h->count=127;h->value[125][7]+=500;
 assert(run130(h,0,1));
 double ref130[QDIM];Heads116 j130={h,tile130->q[0],ref130};
 assert(parallel114(heads116,&j130));
 for(unsigned i=0;i<QDIM;i++)assert(close136(ref130[i],tile130->y[0][i]));
 puts("PASS rejected draft crossing GPU threshold and CPU replay");
 h->count=127;tile130->q[0][0]=NAN;assert(!run130(h,0,1));
 assert(tiles136==15&&bytes136==bytesExpected136+16ULL*128*QHEADS);
 printf("PASS resident softmax, 15 tiles, peak absolute error %.17g, avoided %llu bytes\n",maxError136,bytes136);
 drop127();assert(!kern130[2]);assert(!tile130&&!prog130&&!synced130[5]&&!queue126);
 for(unsigned i=0;i<4;i++)assert(!mem130[i]);
 free(h);puts("PASS causal GPU attention, variable widths, rewind, nonfinite, bounds and release");
}
#endif
int main(void){
 policytest140();
 Cpu125 cpus125[]={{8,0,1,0},{9,0,1,0},{10,1,0,0},{11,2,1,1},{12,3,1,2},{13,4,1,8},{14,5,1,0}};
 uint32_t ids125[64];
 assert(pick125(cpus125,7,2,ids125)==2&&ids125[0]==8&&ids125[1]==14);
 assert(!pick125(cpus125,7,3,ids125)&&!pick125(cpus125,2,1,ids125)&&!pick125(cpus125,0,1,ids125));
 printf("PASS hybrid selection, SMT, parked, reserved and fallback. Native preferred cores %u\n",prefer125(4));
 assert(release125()&&!preferred125);
 Policy121 p121={2,0,0};feedback121(&p121,2,2);assert(p121.width==3);
 feedback121(&p121,3,2);assert(p121.width==2&&p121.cool==4);
 feedback121(&p121,2,0);assert(p121.width==1&&p121.cool==24&&p121.misses==2);
 puts("PASS adaptive prediction growth, partial and full rollback");
 tables113();
#ifdef _WIN32
 if(getenv("TRIA_QUALIFY_GPU")){gpu_test140();shared_test140();}
#endif
 int simd=accelerated;
 unsigned ids120[4096],draft120[3];
 for(int i=0;i<4096;i++)ids120[i]=1000+i%3;
 assert(!auto120(ids120,9,3,draft120));assert(auto120(ids120,32,3,draft120)==3);
 assert(!propose120(ids120,5,3,draft120));
 assert(propose120(ids120,4096,3,draft120)==3);
 assert(draft120[0]==1001&&draft120[1]==1002&&draft120[2]==1000);
 assert(propose120(ids120,15,1,draft120)==1);
 assert(!propose120(ids120,15,4,draft120));
 unsigned stop120[]={1000,1001,1002,1003,1004,11,1000,1001,1002,1003,1004};
 assert(!propose120(stop120,11,3,draft120));
 puts("PASS repeat lookup bounds, overlap and control rejection");
 enum {N=128};
 unsigned char q[N*D/64*18];
 double x[D],a[N],b[N],peak=0;
 Tensor t={.dim={D,N},.rank=2,.type=42,.size=sizeof q};
 srand(113);
 for(int i=0;i<D;i++)x[i]=sin(i*0.17);
 for(size_t i=0;i<sizeof q;i+=18){
  q[i]=i%256;q[i+1]=48+i%12;
  for(size_t j=2;j<18;j++){
   int u=0;
   for(int k=0;k<4;k++)u|=(rand()%3)<<(2*k);
   q[i+j]=u;
  }
 }
 if(simd&&__builtin_cpu_supports("fma")){
  float *gate=malloc(D*EXPERTS*sizeof(float));assert(gate);
  for(unsigned i=0;i<D*EXPERTS;i++)gate[i]=sin(i*0.03);
  double z[EXPERTS];static double refgate[128][EXPERTS];
  for(unsigned run=0;run<4;run++){
   int group=run==1||run==2;clock_t t0=clock();
   for(int rep=0;rep<128;rep++){
    gate[1]=rep;
    if(group)gate123((const unsigned char *)gate,x,z);
    else for(unsigned e=0;e<EXPERTS;e++){
     double sum=0;for(int j=0;j<D;j++)sum+=x[j]*gate[e*D+j];z[e]=sum;
    }
    if(!run)memcpy(refgate[rep],z,sizeof z);else assert(!memcmp(refgate[rep],z,sizeof z));
   }
   printf("PASS router %s %.2f ms\n",group?"grouped":"serial",1000.*(clock()-t0)/CLOCKS_PER_SEC);
  }
  free(gate);
  int saved123=accelerated;accelerated=1;
  Tensor route={.rank=3,.type=42,.dim={D,INNER,EXPERTS},.size=(size_t)INNER*(D/64)*18*EXPERTS};
  assert(budget123(1,1,0)==128&&budget123(4,4,1)==4&&!budget123(0,1,0));
  assert(warm123(q,&route,0,128)==128&&!warm123(q,&route,EXPERTS,1)&&!warm123(q,&route,0,129));
  route.size--;assert(!warm123(q,&route,0,1));
  accelerated=0;assert(!budget123(1,1,0));accelerated=saved123;
  puts("PASS adaptive prefetch budget, route bounds and exact gate");
  Tile119 *tile=malloc((size_t)N*D/256*sizeof(*tile));assert(tile);
  assert(pack119(q,N,D,tile));
  assert(rows113(q,N,D,x,a));
  assert(cached119(tile,N,D,x,b));
  assert(!memcmp(a,b,sizeof a));
  memset(b,0,sizeof b);
  for(int n=1;n<=N;n++){
   memset(b,0,sizeof b);
   assert(stream122(q,n,D,x,b)&&!memcmp(a,b,n*sizeof(double)));
  }
  for(unsigned width=INNER;width<=2*SHARED;width+=64){
   unsigned char *m=malloc((size_t)9*width/64*18);double *input=malloc(width*sizeof(double));assert(m&&input);
   for(unsigned j=0;j<width;j++)input[j]=x[j%D];
   memcpy(m,q,(size_t)9*width/64*18);
   double ref[9],got[9];assert(pair119(m,9,width,input,ref)&&stream122(m,9,width,input,got));
   assert(!memcmp(ref,got,sizeof ref));
   m[2]=255;assert(!stream122(m,9,width,input,got));
   m[2]=0;m[0]=255;m[1]=127;assert(!stream122(m,9,width,input,got));
   free(m);free(input);
  }
  puts("PASS streaming projection rows 1..128, widths 1856..7424, invalid codes and scales");
  for(int run=0;run<4;run++){
   int four=run==1||run==2;
   clock_t t0=clock();
   for(int rep=0;rep<512;rep++){
    assert((four?stream122:pair119)(q,N,D,x,b));assert(!memcmp(a,b,sizeof a));
   }
   printf("PASS %s 65536 rows %.2f ms\n",four?"stream122":"pair119",1000.*(clock()-t0)/CLOCKS_PER_SEC);
  }
  memset(b,0,sizeof b);
  assert(pair119(q,N-1,D,x,b));
  assert(!memcmp(a,b,(N-1)*sizeof(double)));
  unsigned char old=q[2];q[2]=3;assert(!pack119(q,N,D,tile));q[2]=old;
  old=q[1];q[1]=124;assert(!pack119(q,N,D,tile));q[1]=old;
  table119[0]=(Entry119){q,tile};entries119=1;
  assert(find119(q)==tile&&!find119(q+1));
  release119();assert(!find119(q)&&!bytes119);
  puts("PASS weight cache, exact AVX2 rows, odd tail, invalid codes, scales and release");
 }
 Block117 *m=calloc(1,sizeof *m);assert(m);
 for(unsigned w=1;w<=8;w++){
  m->count=w;
  for(unsigned i=0;i<w;i++)for(unsigned j=0;j<ROUTES;j++)m->ids[i][j]=(i+j)%9;
  assert(group118(m));
  unsigned covered[8][7]={0};
  for(unsigned i=0;i<m->jobs;i++){
   Job118 *job=m->job+i;
   assert(job->count>=1&&job->count<=4);
   for(unsigned j=0;j<job->count;j++){
    unsigned t0=job->token[j],s=job->slot[j];
    assert(t0<w&&s<=ROUTES&&job->id==(s?m->ids[t0][s-1]:EXPERTS));
    covered[t0][s]++;
   }
  }
  for(unsigned i=0;i<w;i++)for(unsigned j=0;j<=ROUTES;j++)assert(covered[i][j]==1);
 }
 m->ids[0][0]=EXPERTS;assert(!group118(m));free(m);
 static double inputs[8][D],results[8][N];
 const double *xx[8];double *yy[8];
 for(int i=0;i<8;i++){
  xx[i]=inputs[i];yy[i]=results[i];
  for(int j=0;j<D;j++)inputs[i][j]=cos((i+1)*j*0.017);
 }
 for(int mode=0;mode<=simd;mode++){
  accelerated=mode;
  for(unsigned n=1;n<=4;n++)for(unsigned len=1;len<=4096;len++){
   unsigned w=width118(len,n,mode);
   assert(w&&w<=len&&w<=n*(mode?2:1));
  }
  for(unsigned w=1;w<=8;w++){
   assert(tile118(q,N,D,xx,yy,w));
   for(unsigned i=0;i<w;i++){
    assert(project(q,&t,0,N,D,xx[i],a));assert(!memcmp(yy[i],a,sizeof a));
   }
  }
  double act[D],dst[D]={0};
  memcpy(act,x,sizeof act);relu118(act,D);reduce118(dst,act,0.25);
  for(unsigned i=0;i<D;i++)assert(dst[i]==(x[i]>0?x[i]*x[i]*0.25:0));
 }
 puts("PASS adaptive tails 1..4096, expert group coverage, activation, reduction and projection widths 1..8");
 accelerated=0;
 assert(project(q,&t,0,N,D,x,a));
 assert(start114(4));stateTest118();
#ifdef _WIN32
 if(getenv("TRIA_QUALIFY_GPU")){attentionTest140();assert(simd);accelerated=simd;matrixTest140();accelerated=0;}
#endif
 assert(project(q,&t,0,N,D,x,b));
 assert(!memcmp(a,b,sizeof(a)));
 if(simd){
  accelerated=1;
  double xs[4][D],ys[4][N],ref117[N];
  const double *in[4];double *out117[4];
  for(int j=0;j<4;j++){
   in[j]=xs[j];out117[j]=ys[j];
   for(int i=0;i<D;i++)xs[j][i]=sin((j+1)*i*0.17);
  }
  assert(four117(q,N,D,in,out117));
  for(int j=0;j<4;j++){
   assert(rows113(q,N,D,in[j],ref117));
   assert(!memcmp(ref117,out117[j],sizeof ref117));
  }
  puts("PASS four batched vectors bit-identical to single AVX2 rows");

  assert(project(q,&t,0,N,D,x,b));
  for(int i=0;i<N;i++){
   double diff=fabs(a[i]-b[i]);
   assert(diff<1e-10);
   if(diff>peak)peak=diff;
  }
 }
 for(int mode=0;mode<=simd;mode++){
  accelerated=mode;
  q[2]=3;assert(!project(q,&t,0,N,D,x,b));
  q[2]=0;q[1]=124;assert(!project(q,&t,0,N,D,x,b));
  q[1]=48;
 }
 printf("PASS %d rows, SIMD %d, max absolute difference %.12g, invalid codes and scales rejected\n",N,simd,peak);
 q[2]=0;q[1]=48;
 for(int k=0;k<200;k++){
  pthread_mutex_lock(&lock114);team114=1+k%4;pthread_mutex_unlock(&lock114);
  assert(project(q,&t,0,N,D,x,b));
  if(!k)memcpy(a,b,sizeof(a));else assert(!memcmp(a,b,sizeof(a)));
 }
 if(simd){
  unsigned char row[D/32*34];double maxErr=0;
  for(int test=0;test<256;test++){
   double ref=0;
   for(int j=0;j<D;j+=32){
    unsigned char *p=row+j/32*34;p[0]=rand()%256;p[1]=36+rand()%16;
    double dot=0;
    for(int k=0;k<32;k++){
     p[k+2]=(unsigned char)rand();dot+=(int8_t)p[k+2]*x[j+k];
    }
    ref+=dot*fp16(p);
   }
   if(test<32){
    static Verify120 verify;
    verify.weights=row;
    for(int i=0;i<4;i++)for(int j=0;j<D;j++)verify.x[i][j]=x[j]+.01*i;
    for(unsigned w=2;w<=4;w++){
     verify.width=w;assert(stripe120(&verify,0,VOCAB111));
     for(unsigned i=0;i<w;i++)assert(verify.best[0][i].logit==score116(row,verify.x[i]));
    }
   }
   double error=fabs(score116(row,x)-ref);
   assert(error<1e-9);if(error>maxErr)maxErr=error;
  }
  screen_test121();puts("PASS exact verification logits across widths 2..4");
  printf("PASS 256 Q8 rows vs scalar, max absolute error %.12g\n",maxErr);
 }
 History109 *cache=calloc(1,sizeof(*cache));assert(cache);
 double query[QDIM]={0},key[KDIM]={0},value[KDIM],out[QDIM];
 for(int i=0;i<KDIM;i++)value[i]=i+1;
 cache->count=SLOTS-1;
 for(unsigned i=0;i<SLOTS-1;i++)for(unsigned j=0;j<KDIM;j++)cache->value[i][j]=(i&7)+j;
 assert(attend109(cache,query,key,value,out)&&cache->count==4096);
 assert(!attend109(cache,query,key,value,out));
 for(int i=0;i<QDIM;i++){
  int j=(i/(16*HEAD))*HEAD+i%HEAD;
  assert(fabs(out[i]-(j+3.5+(1.-7.)/4096.))<1e-12);
 }
 free(cache);puts("PASS attention at position 4096 and overflow rejection");
 puts("PASS 200 transitions across 1 to 4 active lanes");shutdown114();return 0;
}