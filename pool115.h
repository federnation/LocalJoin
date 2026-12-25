/* Synchronous dispatch. Only the main inference thread submits work.
   Each lane owns its output range until the barrier. */
#include <pthread.h>
enum { MAX_THREADS114=4 };
typedef int (*Task114)(void *,unsigned,unsigned);
static unsigned capacity115=1,team114=1,epoch114,waiting114;
static int stop114,ok114;
static Task114 task114;
static void *arg114;
static pthread_t pool114[MAX_THREADS114];
static pthread_mutex_t lock114=PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t begin114=PTHREAD_COND_INITIALIZER,end114=PTHREAD_COND_INITIALIZER;
static void *worker114(void *index){
 unsigned seen=0,id=(unsigned)(uintptr_t)index;
 pthread_mutex_lock(&lock114);
 for(;;){
  while(!stop114&&seen==epoch114)pthread_cond_wait(&begin114,&lock114);
  if(stop114)break;
  seen=epoch114;
  if(id>=team114)continue;
  pthread_mutex_unlock(&lock114);
  int ok=task114(arg114,id,team114);
  pthread_mutex_lock(&lock114);
  ok114&=ok;
  if(!--waiting114)pthread_cond_signal(&end114);
 }
 pthread_mutex_unlock(&lock114);
 return NULL;
}
static void shutdown114(void){
 pthread_mutex_lock(&lock114);stop114=1;
 pthread_cond_broadcast(&begin114);pthread_mutex_unlock(&lock114);
 for(unsigned i=1;i<capacity115;i++)pthread_join(pool114[i],NULL);
}
static int start114(unsigned n){
 REQUIRE(n&&n<=MAX_THREADS114);
 for(unsigned i=1;i<n;i++){
  if(pthread_create(pool114+i,NULL,worker114,(void *)(uintptr_t)i)){shutdown114();return 0;}
  capacity115++;team114=capacity115;
 }
 return 1;
}
static int parallel114(Task114 fn,void *arg){
 if(team114==1)return fn(arg,0,1);
 pthread_mutex_lock(&lock114);
 task114=fn;arg114=arg;waiting114=team114-1;ok114=1;epoch114++;
 pthread_cond_broadcast(&begin114);pthread_mutex_unlock(&lock114);
 int result=fn(arg,0,team114);
 pthread_mutex_lock(&lock114);
 while(waiting114)pthread_cond_wait(&end114,&lock114);
 result&=ok114;arg114=NULL;
 pthread_mutex_unlock(&lock114);
 return result;
}