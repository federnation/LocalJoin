/* RC127 owns the same private OpenCL objects as RC126, exclusively.
   Routed weights are reusable only on a matching conversation prefix. */
enum {MAX129=8};
static unsigned prepared141,used141;
static unsigned reused140,forecasts140,hits140;
static unsigned dual139,holds139,evict139;
static unsigned routes138,checks138,loads138;
static unsigned prompt129,tiles129;
static unsigned used127,checked127,reason127;
static int enabled127;
static unsigned cache128,transfers128;
static unsigned long long wait128;
#ifdef _WIN32
enum {BLOCKS127=D*SHARED/64,LAYERS127=23};
enum { R138=D*INNER/64, BASE138=46*BLOCKS127, SLOTS139=2*LAYERS127, END138=BASE138+2*SLOTS139*R138 };
static unsigned hot138[SLOTS139],votes138[LAYERS127][EXPERTS],seen138[SLOTS139];
static double rin138[2][MAX129*D],rout138[2][MAX129*D];
typedef struct {unsigned age,pressure,cool,replaced;} Balance139;
static Balance139 balance139[LAYERS127];
static unsigned trend140[LAYERS127][EXPERTS],forecast140[LAYERS127],prior140[SLOTS139];
/* One speculative candidate at a time. Only the inference thread owns
   the OpenCL queue. The worker reads validated, immutable model weights. */
static struct {
 HANDLE thread;
 const unsigned char *model;
 const Tensor *weights;
 unsigned layer, route;
 unsigned char packed[2][R138*20];
 int ready, uploading;
} prefetch141;
static unsigned char attempted141[LAYERS127], confirmations142[LAYERS127];
static unsigned remaining142;
enum { REQUIRED_CONFIRMATIONS142=2 };

static void join141(void){
 if(!prefetch141.thread)return;
 if(WaitForSingleObject(prefetch141.thread,INFINITE)!=WAIT_OBJECT_0)exit(5);
 CloseHandle(prefetch141.thread);
 prefetch141.thread=NULL;
}

static void turn140(void){
 join141();
 prefetch141.ready=0;prefetch141.route=0;
 memset(attempted141,0,sizeof attempted141);
 SecureZeroMemory(balance139,sizeof balance139);
 SecureZeroMemory(votes138,sizeof votes138);
 SecureZeroMemory(prior140,sizeof prior140);
 SecureZeroMemory(seen138,sizeof seen138);SecureZeroMemory(rin138,sizeof rin138);
 SecureZeroMemory(rout138,sizeof rout138);
}
static void reset138(void){
 turn140();
 SecureZeroMemory(hot138,sizeof hot138);
 SecureZeroMemory(trend140,sizeof trend140);
 SecureZeroMemory(forecast140,sizeof forecast140);
 SecureZeroMemory(confirmations142,sizeof confirmations142);
}
static const Tensor *map127[LAYERS127];
static int resident127;
static int (WINAPI *flush127)(Obj126);
static const char *shader127=
 "#pragma OPENCL EXTENSION cl_khr_fp64 : enable\n#pragma OPENCL FP_CONTRACT OFF\n"
 "__kernel void shared_mlp(__global const uchar16 *code,__global const float *scale,"
 "__constant const double4 *lut,__global const double4 *input,__global double *output,"
 "uint offset,uint blocks,uint activate){"
 "uint row=get_global_id(0),rows=activate>1?activate:get_global_size(0);uint token=get_global_id(1);input+=token*blocks*16;output+=token*get_global_size(0);double acc=0.0;"
 "for(uint j=0;j<blocks;j++){uint p=offset+j*rows+row;"
 "uchar16 q=code[p];double4 a=(double4)(0.0),b=a;"
 "for(uint k=0;k<16;k+=2){a+=lut[q[k]]*input[16*j+k];b+=lut[q[k+1]]*input[16*j+k+1];}"
 "double4 z=a+b;acc+=(double)scale[p]*((z.x+z.y)+(z.z+z.w));}"
 "if(activate==1)acc=acc>0.0?acc*acc:0.0;output[row]=acc;}"
 /* Horizontal fusion. Each work item evaluates up to two independent tokens
    with one decode of the packed ternary block, preserving reduction order. */
 "__kernel void paired135(__global const uchar16 *code,__global const float *scale,"
 "__constant const double4 *lut,__global const double4 *input,__global double *output,"
 "uint offset,uint blocks,uint count){"
 "uint row=get_global_id(0),rows=get_global_size(0),t=2*get_global_id(1),stride=blocks*16;"
 "input+=t*stride;output+=t*rows;double acc=0.0,other=0.0;"
 "for(uint j=0;j<blocks;j++){uint p=offset+j*rows+row;"
 "uchar16 q=code[p];double4 a=(double4)(0.0),b=a,c=a,d=a;"
 "for(uint k=0;k<16;k+=2){double4 u=lut[q[k]],v=lut[q[k+1]];uint i=16*j+k;"
 "a+=u*input[i];b+=v*input[i+1];"
 "if(t+1<count){c+=u*input[stride+i];d+=v*input[stride+i+1];}}"
 "double4 z=a+b,w=c+d;double factor=(double)scale[p];"
 "acc+=factor*((z.x+z.y)+(z.z+z.w));other+=factor*((w.x+w.y)+(w.z+w.w));}"
 "output[row]=acc;if(t+1<count)output[rows+row]=other;}";
static Obj126 tmp127,event128;
static int (WINAPI *finish128)(Obj126);
static int (WINAPI *waitEvent128)(U126,const Obj126*);
static int (WINAPI *releaseEvent128)(Obj126);
/* The in-order queue owns these staging arrays until read completion.
   No pointer into a caller's stack survives an asynchronous submission. */
static double input128[MAX129*D],output128[MAX129*D];
static int pending128;
static void drain128(void){
 if((pending128||prefetch141.uploading)&&queue126&&finish128&&finish128(queue126))exit(5);
 if(event128){releaseEvent128(event128);event128=NULL;}
 pending128=0;prefetch141.uploading=0;
 SecureZeroMemory(input128,sizeof input128);SecureZeroMemory(output128,sizeof output128);
}
static void release130(void);
static void release132(void);
static void drop127(void){
 drain128();reset138();release132();release130();cache128=0;
 if(tmp127)clReleaseMemObject(tmp127);
 tmp127=NULL;free126();resident127=0;memset(map127,0,sizeof map127);
}
static int packHost141(const unsigned char *p,const Tensor *w,unsigned down,unsigned route,unsigned char *buf){
 unsigned inner=route?INNER:SHARED,blocks=route?R138:BLOCKS127;
 unsigned rows=down?D:inner,cols=down?inner:D;
 REQUIRE(down<=1&&route<=EXPERTS&&w->rank==(route?3u:2u)&&w->type==42&&w->dim[0]==cols&&w->dim[1]==rows);
 REQUIRE(!route||w->dim[2]==EXPERTS);
 REQUIRE(w->size==(size_t)blocks*18*(route?EXPERTS:1)&&w->off<=SIZE108-DATA108-w->size);
 float *sc=(float *)(buf+blocks*16);
 int ok=1;
 for(unsigned row=0;row<rows&&ok;row++)for(unsigned j=0;j<cols/64;j++){
  const unsigned char *b=p+w->off+(route?(size_t)(route-1)*blocks*18:0)+(row*(cols/64)+j)*18;
  unsigned pos=j*rows+row;sc[pos]=(float)fp16(b);
  if(!isfinite(sc[pos])){ok=0;break;}
  memcpy(buf+pos*16,b+2,16);
  for(unsigned k=2;k<18;k++)if(b[k]&(b[k]>>1)&0x55){ok=0;break;}
 }
 return ok;
}
static int packWeights138(const unsigned char *p,const Tensor *w,unsigned layer,unsigned down,unsigned route){
 unsigned blocks=route?R138:BLOCKS127;
 REQUIRE(layer<(route?SLOTS139:LAYERS127));
 unsigned char *buf=malloc(blocks*20);REQUIRE(buf);
 size_t at=(route?BASE138:0)+(2*layer+down)*blocks;
 int ok=packHost141(p,w,down,route,buf)&&
  write126(0,at*16,blocks*16,buf)&&write126(1,at*4,blocks*4,buf+blocks*16);
 free(buf);return ok;
}
static DWORD WINAPI prepare141(LPVOID ignored){
 (void)ignored;
 prefetch141.ready=packHost141(prefetch141.model,prefetch141.weights,0,prefetch141.route,prefetch141.packed[0])&&
  packHost141(prefetch141.model,prefetch141.weights+1,1,prefetch141.route,prefetch141.packed[1]);
 return 0;
}
static void schedule141(const unsigned char *p,unsigned layer){
 if(prefetch141.uploading)return;
 if(prefetch141.thread){
  if(WaitForSingleObject(prefetch141.thread,0)!=WAIT_OBJECT_0)return;
  join141();
 }
 unsigned route=forecast140[layer];
 if(confirmations142[layer]<REQUIRED_CONFIRMATIONS142)return;
 if(!route||route==hot138[2*layer]||route==hot138[2*layer+1]||
    attempted141[layer]||balance139[layer].cool||!map127[layer])return;
 prefetch141.model=p;prefetch141.weights=map127[layer]+4;
 prefetch141.layer=layer;prefetch141.route=route;prefetch141.ready=0;
 attempted141[layer]=1;
 prefetch141.thread=CreateThread(NULL,0,prepare141,NULL,0,NULL);
 if(prefetch141.thread){prepared141++;SetThreadPriority(prefetch141.thread,THREAD_PRIORITY_BELOW_NORMAL);}
}
static int admit141(const unsigned char *p,const Tensor *w,unsigned index,unsigned route){
 if(prefetch141.thread&&WaitForSingleObject(prefetch141.thread,0)==WAIT_OBJECT_0)join141();
 if(prefetch141.thread||!prefetch141.ready||prefetch141.uploading||
    prefetch141.model!=p||prefetch141.weights!=w||
    prefetch141.layer!=index/2||prefetch141.route!=route){
  return packWeights138(p,w,index,0,route)&&packWeights138(p,w+1,index,1,route);
 }
 prefetch141.ready=0;
 prefetch141.uploading=1;
 for(unsigned down=0;down<2;down++){
  size_t at=BASE138+(2*index+down)*R138;
  unsigned char *buf=prefetch141.packed[down];
  REQUIRE(!clEnqueueWriteBuffer(queue126,mem126[0],0,at*16,R138*16,buf,0,NULL,NULL));
  REQUIRE(!clEnqueueWriteBuffer(queue126,mem126[1],0,at*4,R138*4,buf+R138*16,0,NULL,NULL));
 }
 used141++;
 return 1;
}
static int pack127(const unsigned char *p,const Tensor *w,unsigned layer,unsigned down){
 return packWeights138(p,w,layer,down,0);
}
static int open127(void){
 REQUIRE(choose126());
 FARPROC fp=GetProcAddress(GetModuleHandleA("OpenCL.dll"),"clFlush");
 REQUIRE(fp);memcpy(&flush127,&fp,sizeof fp);
 fp=GetProcAddress(GetModuleHandleA("OpenCL.dll"),"clFinish");
 REQUIRE(fp);memcpy(&finish128,&fp,sizeof fp);
 fp=GetProcAddress(GetModuleHandleA("OpenCL.dll"),"clWaitForEvents");
 REQUIRE(fp);memcpy(&waitEvent128,&fp,sizeof fp);
 fp=GetProcAddress(GetModuleHandleA("OpenCL.dll"),"clReleaseEvent");
 REQUIRE(fp);memcpy(&releaseEvent128,&fp,sizeof fp);
 int err=0;
 ctx126=clCreateContext(NULL,1,&device126,NULL,NULL,&err);REQUIRE(ctx126&&!err);
 queue126=clCreateCommandQueue(ctx126,device126,0,&err);REQUIRE(queue126&&!err);
 program126=clCreateProgramWithSource(ctx126,1,&shader127,NULL,&err);REQUIRE(program126&&!err);
 REQUIRE(!clBuildProgram(program126,1,&device126,"-cl-std=CL1.2",NULL,NULL));
 kernel126=clCreateKernel(program126,"shared_mlp",&err);REQUIRE(kernel126&&!err);
 size_t sizes[]={END138*16,END138*4,sizeof lanes,sizeof input128,sizeof output128};
 for(unsigned i=0;i<5;i++){
  mem126[i]=clCreateBuffer(ctx126,i<4?4:2,sizes[i],NULL,&err);REQUIRE(!err&&mem126[i]);
  if(i<3)REQUIRE(!clSetKernelArg(kernel126,i,sizeof(Obj126),mem126+i));
 }
 tmp127=clCreateBuffer(ctx126,1,MAX129*SHARED*sizeof(double),NULL,&err);
 REQUIRE(!err&&tmp127&&write126(2,0,sizeof lanes,lanes));return 1;
}
static int load127(const unsigned char *p,const Tensor *tab){
 REQUIRE(open127());
 unsigned n=0;
 for(unsigned i=0;i+6<COUNT;i++)if(strstr(tab[i].name,".exp_probs_b.bias")){
  REQUIRE(n<LAYERS127&&strstr(tab[i+3].name,".ffn_up_shexp.weight")&&strstr(tab[i+2].name,".ffn_down_shexp.weight"));
  REQUIRE(pack127(p,tab+i+3,n,0)&&pack127(p,tab+i+2,n,1));map127[n++]=tab+i;
 }
 REQUIRE(n==LAYERS127);resident127=1;return 1;
}
static int launch138(unsigned base,unsigned inner,unsigned count){
 for(unsigned pass=0;pass<2;pass++){
  size_t rows=pass?D:inner;
  Obj126 src=pass?tmp127:mem126[3],dst=pass?mem126[4]:tmp127;
  unsigned args[]={base+pass*(D*inner/64),(pass?inner:D)/64,1-pass};
  REQUIRE(!clSetKernelArg(kernel126,3,sizeof src,&src)&&!clSetKernelArg(kernel126,4,sizeof dst,&dst));
  for(unsigned j=0;j<3;j++)REQUIRE(!clSetKernelArg(kernel126,j+5,4,args+j));
  size_t grid[2]={rows,count};
  REQUIRE(!clEnqueueNDRangeKernel(queue126,kernel126,2,NULL,grid,NULL,0,NULL,NULL));
 }
 return 1;
}
/* The same in-order queue reuses scratch only after the shared read.
   Keep the final event so one wait protects both sets of host buffers. */
static int submit138(unsigned layer,unsigned count,unsigned bank){
 REQUIRE(pending128&&event128&&count&&count<=MAX129&&layer<SLOTS139&&bank<2);
 REQUIRE(!clEnqueueWriteBuffer(queue126,mem126[3],0,0,count*D*sizeof(double),rin138[bank],0,NULL,NULL));
 REQUIRE(launch138(BASE138+2*layer*R138,INNER,count));
 Obj126 last=NULL;
 REQUIRE(!clEnqueueReadBuffer(queue126,mem126[4],0,0,count*D*sizeof(double),rout138[bank],0,NULL,&last)&&last);
 releaseEvent128(event128);event128=last;
 return !flush127(queue126);
}
static int submit129(unsigned layer,const double *const *x,unsigned count){
 REQUIRE(count&&count<=MAX129&&layer<LAYERS127&&!pending128&&!event128);
 for(unsigned i=0;i<count;i++)memcpy(input128+i*D,x[i],D*sizeof(double));
 REQUIRE(!clEnqueueWriteBuffer(queue126,mem126[3],0,0,count*D*sizeof(double),input128,0,NULL,NULL));
 pending128=count;
 REQUIRE(launch138(2*layer*BLOCKS127,SHARED,count));
 REQUIRE(!clEnqueueReadBuffer(queue126,mem126[4],0,0,count*D*sizeof(double),output128,0,NULL,&event128));
 transfers128++;
 return !flush127(queue126);
}
static int submit127(unsigned layer,const double *x){return submit129(layer,&x,1);}
static int read129(double *const *out,unsigned count){
 REQUIRE(count&&count<=MAX129&&pending128==(int)count&&event128);
 double start=now126();
 REQUIRE(!waitEvent128(1,&event128));
 wait128+=(unsigned long long)((now126()-start)*1000+.5);
 pending128=0;prefetch141.uploading=0;releaseEvent128(event128);event128=NULL;
 for(unsigned i=0;i<count;i++)memcpy(out[i],output128+i*D,D*sizeof(double));
 SecureZeroMemory(input128,sizeof input128);SecureZeroMemory(output128,sizeof output128);
 for(unsigned t=0;t<count;t++)for(unsigned i=0;i<D;i++)REQUIRE(isfinite(out[t][i]));
 return 1;
}
static int read127(double *out){return read129(&out,1);}
static int clear127(void){
 _Static_assert((int)SHARED>=D,"staging clear");
 static const double zeros[MAX129*SHARED]={0};
 return write126(3,0,sizeof input128,zeros)&&write126(4,0,sizeof input128,zeros)&&
  !clEnqueueWriteBuffer(queue126,tmp127,1,0,sizeof zeros,zeros,0,NULL,NULL);
}
static void fail127(unsigned reason){reason127=reason;enabled127=0;drop127();}
static int enqueue127(const Tensor *t,const double *x){
 if(!enabled127)return 0;
 unsigned j=0;while(j<LAYERS127&&map127[j]!=t)j++;
 if(j==LAYERS127||!submit127(j,x)){fail127(3);return 0;}
 return 1;
}
static int finish127(Experts116 *m){
 double *dst=m->partial[0];
 int valid=read127(dst);
 if(valid&&(used127-prompt129<23||(used127-prompt129)%32==0)){
  double ref[D]={0};
  REQUIRE(branch(m->p,m->t+3,m->t+2,0,SHARED,m->x,ref,1));checked127++;
  for(unsigned i=0;i<D;i++)if(dst[i]!=ref[i]){valid=0;break;}
  if(!valid){memcpy(dst,ref,sizeof ref);fail127(4);return 1;}
 }
 if(valid){used127++;return 1;}
 fail127(3);memset(dst,0,D*sizeof(double));
 return branch(m->p,m->t+3,m->t+2,0,SHARED,m->x,dst,1);
}
static void begin127(int on,const unsigned char *p,const Tensor *tab){
 turn140();reused140=forecasts140=hits140=prepared141=used141=0;
 if(on&&resident127)memcpy(prior140,hot138,sizeof prior140);
 else reset138();
 dual139=holds139=evict139=0;routes138=checks138=loads138=0;
 used127=checked127=reason127=enabled127=0;
 prompt129=tiles129=0;transfers128=0;wait128=0;cache128=0;
 if(!on){if(resident127)drop127();return;}
 cache128=resident127?2:1;
 if(!accelerated||(!resident127&&!load127(p,tab))){fail127(2);return;}
 if(!room126(device126,1024)){fail127(2);return;}
 enabled127=1;
}
static void end127(void){if(resident127&&!clear127())fail127(3);turn140();}
#else
static int enqueue127(const Tensor *t,const double *x){(void)t;(void)x;return 0;}
static int finish127(Experts116 *m){(void)m;return 0;}
static void begin127(int on,const unsigned char *p,const Tensor *tab){(void)p;(void)tab;reason127=on;enabled127=0;}
static void end127(void){}
static void drop127(void){free126();}
#endif