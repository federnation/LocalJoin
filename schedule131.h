/* Request-local measurements, separate for each thread count and tile width.
   Both costs exclude common projections. Never skip numerical checks. */
static unsigned cpu131,trials131,holds131;
#ifdef _WIN32
typedef struct { double cpu,gpu; unsigned samples,probes,rest,age,losses,active; } Schedule131;
static Schedule131 sched131[5][9];
static double cpuMs131;
static int eligible131(unsigned end,unsigned width){
 return width>=1&&width<=8&&end<=(unsigned)SLOTS&&end>=(width>=4?512u:width>=2?1024u:2048u);
}
static int choose131(Schedule131 *s){
 if(s->samples<3)return 0;
 if(s->rest){s->rest--;holds131++;return 0;}
 if(!s->active){trials131++;return 1;}
 if(++s->age>=48){s->age=0;return 0;}
 return 1;
}
static void observe131(Schedule131 *s,int gpu,double ms,unsigned count,unsigned end){
 double cost=ms/((double)count*(end-.5*(count-1)));
 if(!(cost>0&&isfinite(cost))){
  memset(s,0,sizeof *s);s->rest=96;return;
 }
 if(!gpu){
  s->cpu=s->samples?.75*s->cpu+.25*cost:cost;
  s->samples++;return;
 }
 s->gpu=s->probes?.6*s->gpu+.4*cost:cost;
 s->probes++;
 if(!s->active){
  if(s->probes<3)return;
  if(s->gpu<s->cpu*.95){s->active=1;return;}
 }else{
  s->losses=s->gpu>s->cpu*1.08?s->losses+1:0;
  if(s->losses<3)return;
 }
 s->active=s->age=s->losses=s->probes=0;s->rest=96;
}
#endif
static void reset131(void){
 cpu131=trials131=holds131=0;
#ifdef _WIN32
 memset(sched131,0,sizeof sched131);cpuMs131=0;
#endif
}