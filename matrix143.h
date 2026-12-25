/* Two resident ternary projections for each of the 23 state-space layers.
   Reuse the FP64 OpenCL program, never its expert kernel argument bindings. */
static unsigned mode132,cache132,passes132,checks132,reason132;
static unsigned projected137,retained143;
static void reset133(void);
static unsigned overlaps134,pairs135;
static unsigned long long wait134;
#ifdef _WIN32
enum { IN132=10304, UP132=IN132*D/64, DOWN132=D*WIDTH/64,
       PACKUP135=(IN132-8*(IN132/128))*(D/64), PACKDOWN135=(D-8*(D/128))*(WIDTH/64),
       STRIDE132=PACKUP135+PACKDOWN135, TOTAL132=23*STRIDE132,
 AT137=(QDIM-8*(QDIM/128))*(D/64), ALL137=TOTAL132+6*(AT137+PACKDOWN135) };
_Static_assert((int)WIDTH==QDIM,"attention projection width");
static const Tensor *map137[6];
static Obj126 buf132[4],kernel132;
static const Tensor *map132[23];
static double in132[B117*WIDTH],out132[B117*IN132];
static double read134[B117*IN132];
static int clean132(void){
 SecureZeroMemory(read134,sizeof read134);
 SecureZeroMemory(in132,sizeof in132);SecureZeroMemory(out132,sizeof out132);
 return (!buf132[2]||!clEnqueueWriteBuffer(queue126,buf132[2],1,0,sizeof in132,in132,0,NULL,NULL))&&
        (!buf132[3]||!clEnqueueWriteBuffer(queue126,buf132[3],1,0,sizeof out132,out132,0,NULL,NULL));
}
static void release132(void){
 if(kernel132||buf132[0]){
  if(!clean132())exit(5);
  if(kernel132)clReleaseKernel(kernel132);
  kernel132=NULL;
  for(unsigned i=0;i<4;i++){if(buf132[i])clReleaseMemObject(buf132[i]);buf132[i]=NULL;}
  memset(map137,0,sizeof map137);memset(map132,0,sizeof map132);
 }
 cache132=0;
 reset133();
}
static int allocate132(void){
 REQUIRE(enabled127&&queue126&&program126&&!kernel132&&room126(device126,1536));
 int err=0;
 kernel132=clCreateKernel(program126,"paired135",&err);REQUIRE(kernel132&&!err);
 size_t sizes[]={ALL137*16,ALL137*4,sizeof in132,sizeof out132};
 for(unsigned i=0;i<4;i++){
  buf132[i]=clCreateBuffer(ctx126,i==3?2:4,sizes[i],NULL,&err);REQUIRE(!err&&buf132[i]);
  REQUIRE(!clSetKernelArg(kernel132,i+(i>=2),sizeof(Obj126),&buf132[i]));
 }
 return !clSetKernelArg(kernel132,2,sizeof(Obj126),mem126+2);
}
static unsigned prefix134(unsigned rows);
static int pack137(const unsigned char *p,const Tensor *w,unsigned rows,unsigned cols,size_t at){
 unsigned blocks=rows*(cols/64);
 REQUIRE(rows&&rows<=IN132&&cols&&cols<=WIDTH&&!(cols%64)&&w->rank==2&&w->type==42&&w->dim[0]==cols&&w->dim[1]==rows);
 REQUIRE(w->size==blocks*18&&w->off<=SIZE108-DATA108-w->size);
 unsigned nr=prefix134(rows);
 blocks=nr*(cols/64);
 REQUIRE(blocks&&at<=ALL137-blocks);
 unsigned char *buf=malloc(blocks*20);REQUIRE(buf);
 float *sc=(float *)(buf+blocks*16);
 int ok=1;
 for(unsigned row=0;row<rows&&ok;row++)for(unsigned j=0;j<cols/64;j++){
  const unsigned char *b=p+w->off+(row*(cols/64)+j)*18;
  float scale=(float)fp16(b);
  if(!isfinite(scale)){ok=0;break;}
  if(row<nr){
   unsigned pos=j*nr+row;sc[pos]=scale;
   memcpy(buf+pos*16,b+2,16);
  }
  for(unsigned k=2;k<18;k++)if(b[k]&(b[k]>>1)&0x55){ok=0;break;}
 }

 ok=ok&&!clEnqueueWriteBuffer(queue126,buf132[0],1,at*16,blocks*16,buf,0,NULL,NULL)&&
        !clEnqueueWriteBuffer(queue126,buf132[1],1,at*4,blocks*4,sc,0,NULL,NULL);
 free(buf);return ok;
}
static int pack132(const unsigned char *p,const Tensor *w,unsigned layer,unsigned down){
 return layer<23&&down<=1&&pack137(p,w,down?D:IN132,down?WIDTH:D,layer*STRIDE132+(down?PACKUP135:0));
}
static int load132(const unsigned char *p,const Tensor *tab){
 REQUIRE(allocate132());
 unsigned n=0;
 for(unsigned i=0;i+8<COUNT;i++)if(strstr(tab[i].name,".ssm_a")){
  REQUIRE(n<23&&strstr(tab[i+5].name,".ssm_in.weight")&&strstr(tab[i+7].name,".ssm_out.weight"));
  REQUIRE(pack132(p,tab+i+5,n,0)&&pack132(p,tab+i+7,n,1));map132[n++]=tab+i;
 }
 REQUIRE(n==23);
 n=0;
 for(unsigned i=0;i+4<COUNT;i++)if(strstr(tab[i].name,".attn_k.weight")){
  REQUIRE(n<6&&strstr(tab[i+1].name,".attn_output.weight")&&strstr(tab[i+2].name,".attn_q.weight"));
  unsigned at=TOTAL132+n*(AT137+PACKDOWN135);
  REQUIRE(pack137(p,tab+i+2,QDIM,D,at)&&pack137(p,tab+i+1,D,QDIM,at+AT137));
  map137[n++]=tab+i;
 }
 return n==6;
}
/* CPU and GPU write disjoint storage until the read event completes. */
typedef struct {const unsigned char *q;const double **x;unsigned rows,cols,nr,count;} Tail134;
static unsigned prefix134(unsigned rows){return rows-8*(rows/128);}
static int tail134(void *arg,unsigned lane,unsigned n){
 Tail134 *m=arg;
 unsigned begin=m->nr+(m->rows-m->nr)*lane/n,end=m->nr+(m->rows-m->nr)*(lane+1)/n;
 double *dst[B117];
 for(unsigned i=0;i<m->count;i++)dst[i]=out132+i*m->rows+begin;
 return begin==end||tile118(m->q+(size_t)begin*(m->cols/64)*18,end-begin,m->cols,m->x,dst,m->count);
}
/* Compute K and V while the paired projection of Q is in flight.
   History length remains uncommitted until output projection succeeds. */
static int kv137(Block117 *m,History109 *h,const double **x){
 REQUIRE(h&&h->count<=SLOTS-m->count);
 for(unsigned v=0;v<2;v++){
  const Tensor *t=m->w+(v?3:0);
  REQUIRE(t->type==42&&t->rank==2&&t->dim[0]==D&&t->dim[1]==KDIM&&
          t->size==KDIM*(D/64)*18&&t->off<=SIZE108-DATA108-t->size);
  double *dst[B117];
  for(unsigned i=0;i<m->count;i++)dst[i]=(v?h->value:h->key)[h->count+i];
  REQUIRE(tile118(m->p+t->off,KDIM,D,x,dst,m->count));
  for(unsigned i=0;i<m->count;i++)for(unsigned j=0;j<KDIM;j++)REQUIRE(isfinite(dst[i][j]));
 }
 return 1;
}
static int runProjection137(Block117 *m,History109 *h,unsigned layer){
 REQUIRE(kernel132&&m->count&&m->count<=B117&&(m->out==0||m->out==1));
 unsigned at,index;
 if(h){
  REQUIRE(layer<6&&m->w);
  /* File order is lexicographic. History slots follow execution order. */
  layer=0;while(layer<6&&map137[layer]!=m->w)layer++;
  REQUIRE(layer<6);
  at=TOTAL132+layer*(AT137+PACKDOWN135)+(m->out?AT137:0);index=m->out?1:2;
 }else{
  while(layer<23&&map132[layer]!=m->w)layer++;
  REQUIRE(layer<23);
  at=layer*STRIDE132+(m->out?PACKUP135:0);index=m->out?7:5;
 }
 unsigned rows=m->out?D:(h?QDIM:IN132),cols=m->out?WIDTH:D;
 const double *x[B117];
 for(unsigned i=0;i<m->count;i++){
  x[i]=m->out?m->f[i].gated:m->f[i].input;
  memcpy(in132+i*cols,x[i],cols*sizeof(double));
 }
 unsigned args[]={at,cols/64,m->count};
 for(unsigned i=0;i<3;i++)REQUIRE(!clSetKernelArg(kernel132,i+5,4,args+i));
 unsigned nr=prefix134(rows),start=((passes132*37u)%(nr/8))*8;
 size_t grid[]={nr,(m->count+1)/2};
 Obj126 evt=NULL;
 Tail134 part={m->p+m->w[index].off,x,rows,cols,nr,m->count};
 int sent=!clEnqueueWriteBuffer(queue126,buf132[2],0,0,cols*m->count*8,in132,0,NULL,NULL)&&
  !clEnqueueNDRangeKernel(queue126,kernel132,2,NULL,grid,NULL,0,NULL,NULL)&&
  !clEnqueueReadBuffer(queue126,buf132[3],0,0,nr*m->count*8,read134,0,NULL,&evt)&&evt&&!flush127(queue126);
 double exact[B117][8],*dst[B117];
 for(unsigned i=0;i<m->count;i++)dst[i]=exact[i];
 int ok=sent&&(!h||m->out||kv137(m,h,x))&&parallel114(tail134,&part)&&tile118(part.q+(size_t)start*(cols/64)*18,8,cols,x,dst,m->count);
 double before=now126();
 if(!sent||waitEvent128(1,&evt)){
  if(finish128(queue126))exit(5);
  ok=0;
 }
 if(evt)releaseEvent128(evt);
 REQUIRE(ok);
 wait134+=(unsigned long long)((now126()-before)*1000.0);
 for(unsigned i=0;i<m->count;i++)memcpy(out132+i*rows,read134+i*nr,nr*8);
 for(unsigned i=0;i<rows*m->count;i++)REQUIRE(isfinite(out132[i]));
 for(unsigned i=0;i<m->count;i++)for(unsigned j=0;j<8;j++)
  if(exact[i][j]!=out132[i*rows+start+j]){reason132=3;return 0;}
 for(unsigned i=0;i<m->count;i++)memcpy(m->out?m->f[i].y:m->f[i].proj,out132+i*rows,rows*8);
 if(h)projected137+=m->count;
 pairs135+=m->count/2;overlaps134++;checks132+=8*m->count;passes132+=m->count;
 return 1;
}
static int dispatch132(Block117 *m){return runProjection137(m,NULL,0);}
#endif
/* Run short alternating trials per phase, projection, tile width and worker
   count. All measurements die with the request, including after cancellation. */
static unsigned cpu133,tests133,changes133,decodeGPU133,decodeCPU133;
#ifdef _WIN32
typedef struct {
 double sample[2][3],base;
 unsigned step,gpu,age,losses,locked,probe,challengerWins;
 double challengerMs;
} Plan133;
static Plan133 plans133[2][2][B117+1][MAX_THREADS114+1];
static double median133(double a,double b,double c){
 if(a>b){double t=a;a=b;b=t;}
 return c<a?a:c>b?b:c;
}
static unsigned pick133(const Plan133 *s){
 if(s->locked)return 0;
 if(s->step<6)return s->step&1;
 return s->probe?!s->gpu:s->gpu;
}
static void observe133(Plan133 *s,double ms){
 if(!(ms>0&&isfinite(ms))){s->locked=1;return;}
 if(s->locked)return;
 if(s->step<6){
  tests133++;
  s->sample[s->step&1][s->step/2]=ms;
  if(++s->step==6){
   double *a=s->sample[0],*b=s->sample[1];
   double cpu=median133(a[0],a[1],a[2]),gpu=median133(b[0],b[1],b[2]);
   unsigned next=gpu<cpu*(s->gpu?1.03:.95);
   changes133+=next!=s->gpu;s->gpu=next;
   s->base=next?gpu:cpu;s->age=s->losses=0;
  }
  return;
 }
 if(s->probe){
  tests133++;
  if(ms<s->base*.92){
   if(++s->challengerWins==1){s->challengerMs=ms;return;}
   s->gpu=!s->gpu;
   s->base=(s->challengerMs+ms)/2;
   changes133++;
  }
  s->probe=s->challengerWins=s->age=s->losses=0;
  return;
 }
 s->losses=ms>s->base*1.35?s->losses+1:0;
 if(++s->age>=12&&s->losses>=3){
  /* A sustained slowdown needs fresh timings on both devices. */
  s->step=0;
 }else if(s->age>=128){
  /* A healthy plan only needs a challenger probe, with confirmation
     before switching. Small variations update the running baseline. */
  s->probe=1;
 }else if(ms<=s->base*1.35&&ms>=s->base*.65){
  s->base+=(ms-s->base)/16;
 }
}
#endif
static void reset133(void){
#ifdef _WIN32
 memset(plans133,0,sizeof plans133);
#endif
}
static void begin132(unsigned on,const unsigned char *p,const Tensor *tab){
 cpu133=tests133=changes133=decodeGPU133=decodeCPU133=0;
 retained143=0;projected137=0;overlaps134=pairs135=0;wait134=0;mode132=on;passes132=checks132=reason132=0;
#ifdef _WIN32
 if(!on){release132();return;}
 int reuse=kernel132!=NULL;
 if(!reuse||on!=2)reset133();
 if(!enabled127||(!reuse&&!load132(p,tab))||!room126(device126,1024)){reason132=1;release132();return;}
 cache132=reuse?2:1;
#else
 (void)p;(void)tab;reason132=on;
#endif
}
/* Keep only completed device choices for the same conversation and resident
   matrix cache. Cancelled or fresh sessions begin with an empty plan. */
static void resume143(int continuation){
#ifdef _WIN32
 if(!continuation||cache132!=2||mode132!=2){reset133();return;}
 for(unsigned phase=0;phase<2;phase++)
  for(unsigned dir=0;dir<2;dir++)
   for(unsigned width=1;width<=B117;width++)
    for(unsigned threads=1;threads<=MAX_THREADS114;threads++){
     Plan133 *plan=&plans133[phase][dir][width][threads];
     if(plan->step!=6||plan->locked){*plan=(Plan133){0};continue;}
     plan->probe=plan->challengerWins=plan->losses=0;
     /* Retain age so frequent short turns still trigger a recheck. */
     retained143++;
    }
#else
 (void)continuation;reset133();
#endif
}
static int project132(Block117 *m){
#ifdef _WIN32
 REQUIRE(m->count&&m->count<=B117&&(m->out==0||m->out==1)&&team114&&team114<=MAX_THREADS114);
 if(mode132&&cache132&&enabled127&&!reason132){
  Plan133 *s=&plans133[!!prefill129][m->out][m->count][team114];
  double start=now126();
  if(mode132==2&&!pick133(s)){
   REQUIRE(parallel114(matrix117,m));
   observe133(s,now126()-start);
   cpu133+=m->count;if(!prefill129)decodeCPU133+=m->count;
   return 1;
  }
  if(dispatch132(m)){
   if(mode132==2)observe133(s,now126()-start);
   if(!prefill129)decodeGPU133+=m->count;
   return 1;
  }
  if(!reason132)reason132=2;
  release132();
 }
#endif
 if(mode132){cpu133+=m->count;if(!prefill129)decodeCPU133+=m->count;}
 return parallel114(matrix117,m);
}
static void report132(void){
 if(!mode132)return;
#ifdef _WIN32
 if(!enabled127&&!reason132)reason132=1;
 if(cache132&&!clean132())exit(5);
#endif
 printf("matrices %u %u %u %u %u %u %u %u %u %u %llu %u %u %u\n",cache132,passes132,checks132,reason132,cpu133,tests133,changes133,decodeGPU133,decodeCPU133,overlaps134,wait134,pairs135,projected137,retained143);
}