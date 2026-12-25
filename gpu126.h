/* Private TRIA worker. Only the immutable Q8 head persists on device.
   Runtime-resolved Windows OpenCL 1.2 ABI. No external shader files. */
static int want126,ready126,disabled126;
static unsigned calls126,hits126,slow126;
static double base126;
#ifdef _WIN32
typedef void *Obj126;
typedef unsigned int U126;
typedef unsigned long long Bits126;
#define API126(type,name,...) static type (WINAPI *name)(__VA_ARGS__)
API126(int,clGetPlatformIDs,U126,Obj126*,U126*);
API126(int,clGetDeviceIDs,Obj126,Bits126,U126,Obj126*,U126*);
API126(int,clGetDeviceInfo,Obj126,U126,size_t,void*,size_t*);
API126(Obj126,clCreateContext,const intptr_t*,U126,const Obj126*,void*,void*,int*);
API126(Obj126,clCreateCommandQueue,Obj126,Obj126,Bits126,int*);
API126(Obj126,clCreateProgramWithSource,Obj126,U126,const char**,const size_t*,int*);
API126(int,clBuildProgram,Obj126,U126,const Obj126*,const char*,void*,void*);
API126(Obj126,clCreateKernel,Obj126,const char*,int*);
API126(Obj126,clCreateBuffer,Obj126,Bits126,size_t,void*,int*);
API126(int,clSetKernelArg,Obj126,U126,size_t,const void*);
API126(int,clEnqueueNDRangeKernel,Obj126,Obj126,U126,const size_t*,const size_t*,const size_t*,U126,const Obj126*,Obj126*);
API126(int,clEnqueueReadBuffer,Obj126,Obj126,U126,size_t,size_t,void*,U126,const Obj126*,Obj126*);
API126(int,clEnqueueWriteBuffer,Obj126,Obj126,U126,size_t,size_t,const void*,U126,const Obj126*,Obj126*);
API126(int,clReleaseMemObject,Obj126);
API126(int,clReleaseKernel,Obj126);
API126(int,clReleaseProgram,Obj126);
API126(int,clReleaseCommandQueue,Obj126);
API126(int,clReleaseContext,Obj126);
static Obj126 ctx126,queue126,program126,kernel126,device126,mem126[5];
static double result126[VOCAB111];
static int api126(void){
 static HMODULE lib;
 if(!lib)lib=LoadLibraryExW(L"OpenCL.dll",NULL,LOAD_LIBRARY_SEARCH_SYSTEM32);
 REQUIRE(lib);
#define RESOLVE126(x) do{FARPROC fn=GetProcAddress(lib,#x);REQUIRE(fn);memcpy(&x,&fn,sizeof x);}while(0)
 RESOLVE126(clGetPlatformIDs);RESOLVE126(clGetDeviceIDs);RESOLVE126(clGetDeviceInfo);
 RESOLVE126(clCreateContext);RESOLVE126(clCreateCommandQueue);RESOLVE126(clCreateProgramWithSource);
 RESOLVE126(clBuildProgram);RESOLVE126(clCreateKernel);RESOLVE126(clCreateBuffer);
 RESOLVE126(clSetKernelArg);RESOLVE126(clEnqueueNDRangeKernel);RESOLVE126(clEnqueueReadBuffer);
 RESOLVE126(clEnqueueWriteBuffer);RESOLVE126(clReleaseMemObject);RESOLVE126(clReleaseKernel);
 RESOLVE126(clReleaseProgram);RESOLVE126(clReleaseCommandQueue);RESOLVE126(clReleaseContext);
 return 1;
}
static void free126(void){
 for(int i=0;i<5;i++){if(mem126[i])clReleaseMemObject(mem126[i]);mem126[i]=NULL;}
 if(kernel126)clReleaseKernel(kernel126);
 if(program126)clReleaseProgram(program126);
 if(queue126)clReleaseCommandQueue(queue126);
 if(ctx126)clReleaseContext(ctx126);
 kernel126=program126=queue126=ctx126=device126=NULL;
 ready126=0;slow126=0;base126=0;
 SecureZeroMemory(result126,sizeof result126);
}
static int room126(Obj126 dev,unsigned mib){
 size_t kb[2]={0};
 return !clGetDeviceInfo(dev,0x4039,sizeof kb,kb,NULL)&&kb[0]>=(size_t)mib*1024;
}
static int choose126(void){
 Obj126 plat[16],dev[16];U126 np=0;
 REQUIRE(api126()&&!clGetPlatformIDs(16,plat,&np)&&np<=16);
 for(U126 i=0;i<np;i++){
  U126 n=0;if(clGetDeviceIDs(plat[i],4,16,dev,&n)||n>16)continue;
  for(U126 j=0;j<n;j++){
   char name[256]={0};Bits126 fp=0;
   if(clGetDeviceInfo(dev[j],0x4038,sizeof name-1,name,NULL)||strcmp(name,"AMD Radeon RX 7600M XT"))continue;
   if(clGetDeviceInfo(dev[j],0x1032,sizeof fp,&fp,NULL)||(fp&7)!=7||!room126(dev[j],1536))continue;
   device126=dev[j];return 1;
  }
 }
 return 0;
}
/* One work item per token. Same evaluation order and half conversion
   as score116. Each plane is contiguous across adjacent work items. */
static const char *shader126=
 "#pragma OPENCL EXTENSION cl_khr_fp64 : enable\n#pragma OPENCL FP_CONTRACT OFF\n"
 "__kernel void qhead(__global const char16 *weights,__global const ushort *scale,"
 "__global const double *table,__constant double4 *x,__global double *output){"
 "uint r=get_global_id(0);double4 sum=(double4)(0.0);"
 "for(uint j=0;j<84;j++){uint pos=j*131072+r;"
 "char16 p=weights[2*j*131072+r],q=weights[(2*j+1)*131072+r];"
 "double4 a=convert_double4(p.s0123)*x[8*j],b=convert_double4(p.s4567)*x[8*j+1];"
 "a+=convert_double4(p.s89ab)*x[8*j+2];b+=convert_double4(p.scdef)*x[8*j+3];"
 "a+=convert_double4(q.s0123)*x[8*j+4];b+=convert_double4(q.s4567)*x[8*j+5];"
 "a+=convert_double4(q.s89ab)*x[8*j+6];b+=convert_double4(q.scdef)*x[8*j+7];"
 "sum+=(a+b)*table[scale[pos]];}output[r]=(sum.x+sum.y)+(sum.z+sum.w);}";
static int write126(unsigned i,size_t offset,size_t size,const void *ptr){
 return !clEnqueueWriteBuffer(queue126,mem126[i],1,offset,size,ptr,0,NULL,NULL);
}
static int upload126(const unsigned char *b){
 enum {N=VOCAB111};
 unsigned char *tmp=malloc(N*34);REQUIRE(tmp);
 int ok=1;
 for(unsigned j=0;j<84&&ok;j++){
  for(unsigned r=0;r<N;r++){
   const unsigned char *p=b+((size_t)r*84+j)*34;
   memcpy(tmp+r*16,p+2,16);memcpy(tmp+(N+r)*16,p+18,16);
   memcpy(tmp+32*N+2*r,p,2);
  }
  ok=write126(0,j*N*32,N*32,tmp)&&write126(1,j*N*2,N*2,tmp+32*N);
 }
 free(tmp);return ok;
}
static int start126(const unsigned char *b){
 _Static_assert(D==2688&&VOCAB111==131072,"TRIA head layout");
 REQUIRE(choose126());
 int err=0;
 ctx126=clCreateContext(NULL,1,&device126,NULL,NULL,&err);REQUIRE(ctx126&&!err);
 queue126=clCreateCommandQueue(ctx126,device126,0,&err);REQUIRE(queue126&&!err);
 program126=clCreateProgramWithSource(ctx126,1,&shader126,NULL,&err);REQUIRE(program126&&!err);
 REQUIRE(!clBuildProgram(program126,1,&device126,"-cl-std=CL1.2",NULL,NULL));
 kernel126=clCreateKernel(program126,"qhead",&err);REQUIRE(kernel126&&!err);
 size_t sizes[]={VOCAB111*D,VOCAB111*84*2,sizeof scales,D*sizeof(double),sizeof result126};
 for(unsigned i=0;i<5;i++){
  mem126[i]=clCreateBuffer(ctx126,i==4?2:4,sizes[i],NULL,&err);
  REQUIRE(!err&&mem126[i]&&!clSetKernelArg(kernel126,i,sizeof(Obj126),mem126+i));
 }
 REQUIRE(write126(2,0,sizeof scales,scales)&&upload126(b));
 ready126=1;return 1;
}
static double now126(void){
 LARGE_INTEGER freq,t;QueryPerformanceFrequency(&freq);QueryPerformanceCounter(&t);
 return 1000.*t.QuadPart/freq.QuadPart;
}
static int run126(const double *x,unsigned *winner){
 const size_t n=VOCAB111;
 REQUIRE(write126(3,0,D*sizeof(double),x));
 REQUIRE(!clEnqueueNDRangeKernel(queue126,kernel126,1,NULL,&n,NULL,0,NULL,NULL));
 REQUIRE(!clEnqueueReadBuffer(queue126,mem126[4],1,0,sizeof result126,result126,0,NULL,NULL));
 unsigned best=0;
 for(unsigned i=0;i<n;i++){
  REQUIRE(isfinite(result126[i]));
  if(result126[i]>result126[best])best=i;
 }
 *winner=best;return 1;
}
static int scrub126(void){
 SecureZeroMemory(result126,sizeof result126);
 return write126(3,0,D*sizeof(double),result126)&&write126(4,0,sizeof result126,result126);
}
#else
static void free126(void){ready126=0;slow126=0;base126=0;}
static int scrub126(void){return 1;}
#endif