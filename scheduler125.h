/* One local policy per Auto request. Only the coordinator may resize
   between completed forward passes, never inside a pool dispatch. */
#include <time.h>
#ifndef _WIN32
#include <unistd.h>
#endif
typedef struct {double wall,cpu,idle,total;unsigned cores;} Sample124;
typedef struct {unsigned busy,free;Sample124 prev;} Schedule124;
#ifdef _WIN32
static double ticks124(FILETIME t){
 return ((double)t.dwHighDateTime*4294967296.+t.dwLowDateTime)*1e-7;
}
#endif
static Sample124 sample124(void){
 Sample124 s={0};
#ifdef _WIN32
 FILETIME i,k,u,a,b;
 if(!GetProcessTimes(GetCurrentProcess(),&a,&b,&k,&u))return s;
 s.cpu=ticks124(k)+ticks124(u);
 s.wall=GetTickCount64()*.001;
 if(GetSystemTimes(&i,&k,&u)){
  SYSTEM_INFO info;GetSystemInfo(&info);s.cores=info.dwNumberOfProcessors;
  s.idle=ticks124(i);s.total=ticks124(k)+ticks124(u);
 }
#else
 struct timespec w,c;
 if(clock_gettime(CLOCK_MONOTONIC,&w)||clock_gettime(CLOCK_PROCESS_CPUTIME_ID,&c))return s;
 s.wall=w.tv_sec+w.tv_nsec*1e-9;s.cpu=c.tv_sec+c.tv_nsec*1e-9;
 FILE *f=fopen("/proc/stat","r");
 if(f){
  double v[8];
  if(fscanf(f,"cpu %lf %lf %lf %lf %lf %lf %lf %lf",v,v+1,v+2,v+3,v+4,v+5,v+6,v+7)==8){
   long n=sysconf(_SC_NPROCESSORS_ONLN);
   if(n>0)s.cores=(unsigned)n;
   s.idle=v[3];for(unsigned j=0;j<8;j++)s.total+=v[j];
  }
  fclose(f);
 }
#endif
 return s;
}
static unsigned decide124(Schedule124 *s,Sample124 t,unsigned active,unsigned cap){
 Sample124 p=s->prev;
 double dt=t.wall-p.wall,work=t.cpu-p.cpu;
 if(dt>=0&&dt<.5)return active;
 s->prev=t;
 if(!(p.wall>0&&dt>=.5&&dt<=30&&work>=0&&work<=dt*active*1.15)){
  s->busy=s->free=0;return active;
 }
 double idle=t.idle-p.idle,total=t.total-p.total;
 int valid=t.cores&&t.cores==p.cores&&total>0&&idle>=0&&idle<=total;
 double spare=valid?t.cores*idle/total:0,ratio=work/(dt*active);
 int busy=ratio<.58||(valid&&spare<.60);
 int clear=ratio>.80&&valid&&spare>=2.;
 s->busy=busy?s->busy+1:0;s->free=clear?s->free+1:0;
 if(s->busy>=2&&active>1){s->busy=0;return active-1;}
 if(s->free>=3&&active<cap){s->free=0;return active+1;}
 return active;
}
static void adjust124(Schedule124 *s){
 unsigned next=decide124(s,sample124(),team114,capacity115);
 if(next==team114)return;
 if(next<team114&&preferred125&&release125()){puts("placement 0");fflush(stdout);}
 pthread_mutex_lock(&lock114);team114=next;pthread_mutex_unlock(&lock114);
 printf("workers %u\n",next);fflush(stdout);
}