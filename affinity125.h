/* Only a private worker process may opt in. Never override an inherited
   CPU set, process affinity restriction or multi-group topology. */
typedef struct {uint32_t id;unsigned char core,level,flags;} Cpu125;
static inline unsigned pick125(const Cpu125 *cpus,unsigned n,unsigned cap,uint32_t *ids){
 if(!n||n>64||!cap||cap>4)return 0;
 unsigned high=0,low=255,k=0;unsigned char used[256]={0};
 for(unsigned i=0;i<n;i++){
  unsigned level=cpus[i].level;
  if(level>high)high=level;
  if(level<low)low=level;
 }
 if(high==low)return 0;
 for(unsigned i=0;i<n;i++){
  Cpu125 c=cpus[i];
  if(c.level!=high||(c.flags&11)||used[c.core])continue;
  used[c.core]=1;ids[k++]=c.id;
 }
 return k>=cap?k:0;
}
static unsigned preferred125;
#ifdef _WIN32
typedef BOOL (WINAPI *Enum125)(void*,ULONG,PULONG,HANDLE,ULONG);
typedef BOOL (WINAPI *Get125)(HANDLE,PULONG,ULONG,PULONG);
typedef BOOL (WINAPI *Set125)(HANDLE,const ULONG*,ULONG);
static Set125 set125;
static unsigned prefer125(unsigned cap){
 HMODULE mod=GetModuleHandleA("kernel32.dll");
 HANDLE self=GetCurrentProcess();DWORD_PTR mask,system;
 if(!mod||!GetProcessAffinityMask(self,&mask,&system)||mask!=system||!mask)return 0;
 Enum125 list;Get125 get;
 FARPROC fn=GetProcAddress(mod,"GetSystemCpuSetInformation");memcpy(&list,&fn,sizeof list);
 fn=GetProcAddress(mod,"GetProcessDefaultCpuSets");memcpy(&get,&fn,sizeof get);
 fn=GetProcAddress(mod,"SetProcessDefaultCpuSets");memcpy(&set125,&fn,sizeof set125);
 ULONG prior[64],count=0,len=0;
 if(!list||!get||!set125||!get(self,prior,64,&count)||count)return 0;
 /* Stable prefix of SYSTEM_CPU_SET_INFORMATION. Step by reported Size. */
 unsigned char buf[8192];Cpu125 cpus[64];uint32_t ids[64];unsigned n=0;
 if(!list(buf,sizeof buf,&len,self,0)||len>sizeof buf)return 0;
 for(unsigned off=0;off<len;){
  ULONG size,type;
  if(len-off<8)return 0;
  memcpy(&size,buf+off,4);memcpy(&type,buf+off+4,4);
  if(size<8||size>len-off)return 0;
  if(!type){
   const unsigned char *b=buf+off;
   if(size<20||n>=64||b[12]||b[13]||b[14]>=64||!(mask&((DWORD_PTR)1<<b[14])))return 0;
   memcpy(&cpus[n].id,b+8,4);
   cpus[n].core=b[15];cpus[n].level=b[18];cpus[n].flags=b[19];n++;
  }
  off+=size;
 }
 unsigned k=pick125(cpus,n,cap,ids);
 if(!k)return 0;
 for(unsigned i=0;i<k;i++)prior[i]=ids[i];
 if(!set125(self,prior,k))return 0;
 preferred125=k;
 ULONG actual[64];
 if(!get(self,actual,64,&count)||count!=k)return 0;
 for(unsigned i=0;i<k;i++){
  unsigned j=0;while(j<k&&actual[j]!=prior[i])j++;
  if(j==k)return 0;
 }
 return k;
}
static int release125(void){
 if(preferred125&&!set125(GetCurrentProcess(),NULL,0))return 0;
 preferred125=0;return 1;
}
#else
static unsigned prefer125(unsigned cap){(void)cap;return 0;}
static int release125(void){return 1;}
#endif