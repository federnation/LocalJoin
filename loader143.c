/* TRIA 140. Read-only single-profile GGUF loader. No provider linkage. */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#ifdef _WIN32
#include <windows.h>
#include <bcrypt.h>
#include <fcntl.h>
#include <io.h>
#else
#include <openssl/evp.h>
#endif
#define SIZE108 9472656320ULL
#define DATA108 7894976ULL
#define REQUIRE(x) do { if(!(x)) return 0; } while(0)
typedef struct {const unsigned char *p;size_t left;} Reader;
typedef struct {char name[128];uint64_t dim[4],off,size;unsigned rank,type;} Tensor;
enum {COUNT=401,D=2688};
static int take(Reader *r,void *dst,size_t n){
 REQUIRE(n<=r->left);
 if(dst)memcpy(dst,r->p,n);
 r->p+=n;r->left-=n;return 1;
}
static int str(Reader *r,char *s,size_t cap){
 uint64_t n; REQUIRE(take(r,&n,8)&&n<cap&&take(r,s,n));
 if(s){REQUIRE(!memchr(s,0,n));s[n]=0;}return 1;
}
static int skip(Reader *r,unsigned t,int array){
 const unsigned lengths[]={1,1,2,2,4,4,4,1,0,0,8,8,8};
 if(t==8)return str(r,NULL,1048577);
 if(t==9){
  uint32_t kind;uint64_t n;
  REQUIRE(!array&&take(r,&kind,4)&&kind!=9&&kind<13&&take(r,&n,8)&&n<=1000000);
  for(uint64_t j=0;j<n;j++)REQUIRE(skip(r,kind,1));
  return 1;
 }
 return t<13&&take(r,NULL,lengths[t]);
}
static int read_rules(Reader *);
static int vocabulary111(Reader *);
static int prompt_ids111(void);
static int directory(const unsigned char *data,size_t bytes,Tensor *tab){
 Reader r={data,DATA108};uint32_t version;uint64_t count,keys;
 REQUIRE(bytes==SIZE108&&!memcmp(data,"GGUF",4)&&take(&r,NULL,4)&&take(&r,&version,4)&&version==3);
 REQUIRE(take(&r,&count,8)&&count==COUNT&&take(&r,&keys,8)&&keys<=10000);
 int arch=0,vocab=0;
 for(unsigned i=0;i<keys;i++){
  char key[256];uint32_t type;
  REQUIRE(str(&r,key,sizeof(key))&&take(&r,&type,4));
  if(!strcmp(key,"general.architecture")){
   char value[64];REQUIRE(!arch&&type==8&&str(&r,value,sizeof(value))&&!strcmp(value,"nemotron_h_moe"));arch=1;
  }else if(!strcmp(key,"tokenizer.ggml.tokens")){REQUIRE(!vocab&&type==9&&vocabulary111(&r));vocab=1;}else if(!strcmp(key,"tokenizer.ggml.merges")){REQUIRE(type==9&&read_rules(&r));}else REQUIRE(skip(&r,type,0));
 }
 REQUIRE(arch&&vocab&&prompt_ids111());
 uint64_t next=0;unsigned kinds[3]={0};
 for(int i=0;i<COUNT;i++){
  Tensor *t=tab+i;
  REQUIRE(str(&r,t->name,sizeof(t->name))&&t->name[0]);
  for(int j=0;j<i;j++)REQUIRE(strcmp(tab[j].name,t->name));
  REQUIRE(take(&r,&t->rank,4)&&t->rank>=1&&t->rank<=4);
  uint64_t n=1;
  for(unsigned j=0;j<t->rank;j++){
   REQUIRE(take(&r,t->dim+j,8)&&t->dim[j]&&t->dim[j]<=8*SIZE108/n);
   n*=t->dim[j];
  }
  REQUIRE(take(&r,&t->type,4)&&take(&r,&t->off,8)&&t->off==next);
  switch(t->type){
   case 0:t->size=n*4;kinds[0]++;break;
   case 8:REQUIRE(!(t->dim[0]%32));t->size=n/32*34;kinds[1]++;break;
   case 42:REQUIRE(!(t->dim[0]%64));t->size=n/64*18;kinds[2]++;break;
   default:return 0;
  }
  REQUIRE(next<=SIZE108-DATA108&&t->size<=SIZE108-DATA108-next);
  next+=(t->size+31)&~31ULL;
 }
 REQUIRE(r.left<32&&next==SIZE108-DATA108&&kinds[0]==237&&kinds[1]==2&&kinds[2]==162);
 return 1;
}
static double slowHalf(const unsigned char *b){
 unsigned h=b[0]+256u*b[1],e=(h>>10)&31,m=h&1023;
 return e==31?NAN:(h&32768?-1:1)*ldexp(e?1024+m:m,e?(int)e-25:-24);
}
#include <immintrin.h>
static double scales[65536], lanes[256][4];
static int accelerated;
static void tables113(void){
 for(unsigned i=0;i<65536;i++){
  unsigned char b[2]={i&255,i>>8};scales[i]=slowHalf(b);
 }
 for(int i=0;i<256;i++)for(int k=0;k<4;k++){
  int code=(i>>(2*k))&3;lanes[i][k]=code==3?NAN:code-1;
 }
 accelerated=!!__builtin_cpu_supports("avx2");
}
static inline double fp16(const unsigned char *b){return scales[b[0]+256u*b[1]];}
__attribute__((target("avx2")))
static int rows113(const unsigned char *q,unsigned rows,unsigned cols,const double *x,double *y){
 for(unsigned r=0;r<rows;r++){
  double sum=0;
  for(unsigned k=0;k<cols;k+=64,q+=18){
   __m256d a=_mm256_setzero_pd(),b=a;
   for(unsigned j=0;j<16;j+=2){
    a=_mm256_add_pd(a,_mm256_mul_pd(_mm256_loadu_pd(lanes[q[j+2]]),_mm256_loadu_pd(x+k+4*j)));
    b=_mm256_add_pd(b,_mm256_mul_pd(_mm256_loadu_pd(lanes[q[j+3]]),_mm256_loadu_pd(x+k+4*j+4)));
   }
   double z[4];_mm256_storeu_pd(z,_mm256_add_pd(a,b));
   sum+=fp16(q)*((z[0]+z[1])+(z[2]+z[3]));
  }
  REQUIRE(isfinite(sum));y[r]=sum;
 }
 return 1;
}
static int fma119;
__attribute__((target("avx2,fma"),optimize("fp-contract=off")))
static int pair119(const unsigned char *q,unsigned rows,unsigned cols,const double *x,double *y){
 size_t stride=cols/64*18;
 for(;rows>=2;rows-=2,y+=2,q+=stride){
  double s0=0,s1=0;
  for(unsigned k=0;k<cols;k+=64,q+=18){
   __m256d a=_mm256_setzero_pd(),b=a,c=a,d=a;
   for(unsigned j=0;j<16;j+=2){
    __m256d u=_mm256_loadu_pd(x+k+4*j),v=_mm256_loadu_pd(x+k+4*j+4);
    a=_mm256_fmadd_pd(u,_mm256_loadu_pd(lanes[q[j+2]]),a);
    b=_mm256_fmadd_pd(v,_mm256_loadu_pd(lanes[q[j+3]]),b);
    c=_mm256_fmadd_pd(u,_mm256_loadu_pd(lanes[q[stride+j+2]]),c);
    d=_mm256_fmadd_pd(v,_mm256_loadu_pd(lanes[q[stride+j+3]]),d);
   }
   double z[4],w[4];_mm256_storeu_pd(z,_mm256_add_pd(a,b));_mm256_storeu_pd(w,_mm256_add_pd(c,d));
   s0+=fp16(q)*((z[0]+z[1])+(z[2]+z[3]));
   s1+=fp16(q+stride)*((w[0]+w[1])+(w[2]+w[3]));
  }
  REQUIRE(isfinite(s0)&&isfinite(s1));y[0]=s0;y[1]=s1;
 }
 return !rows||rows113(q,rows,cols,x,y);
}
#include "pool115.h"
#include "stream122.h"
#include "experts127.h"
#include "attention116.h"
#include "vocab111.h"
#include "state110.h"
#include "bpe116.h"
#include "resident143.h"
static FILE *weights;
static int probe(const unsigned char *p,Tensor *t){
 REQUIRE(!strcmp(t[0].name,"token_embd.weight")&&t[0].type==8&&t[0].dim[0]==D&&t[0].dim[1]==131072);
 REQUIRE(!strcmp(t[9].name,"blk.0.attn_norm.weight")&&t[9].type==0&&t[9].size==D*4);
 double x[D],sum=0,score=0;
 /* Token index 42 is a numerical fixture, not a prompt. */
 for(unsigned i=0;i<D;i++){
  const unsigned char *b=p+t->off+(42*D/32+i/32)*34;
  double v=fp16(b)*(int8_t)b[2+i%32];x[i]=v;sum+=v*v;
 }
 REQUIRE(isfinite(sum)&&sum>0);
 for(unsigned i=0;i<D;i++){
  float scale;memcpy(&scale,p+t[9].off+i*4,4);
  score+=x[i]*scale/sqrt(sum/D+1e-5)*(1+i%17);
 }
 REQUIRE(isfinite(score)&&fabs(score)>1e-9);
#ifdef TRIA_COMPARE
#ifdef _WIN32
 REQUIRE(_setmode(_fileno(stdout),_O_BINARY)>=0);
#endif
#else
 printf("{\"tensors\":401,\"packed\":162,\"bytes\":9472656320,\"norm42\":%.12g,\"cases\":[",score);
#endif
 const unsigned tokens[]={42,0,131071};
 for(int i=0;i<3;i++){
#ifndef TRIA_COMPARE
  if(i)putchar(',');
#endif
  REQUIRE(execute108(p,t,tokens[i]));
 }
#ifndef TRIA_COMPARE
 printf("],\"attention\":[");
#endif
 REQUIRE(attention109(p,t));
#ifndef TRIA_COMPARE
 printf("],\"sequence\":[");
#endif
 Batch110 *a=calloc(1,sizeof(*a));REQUIRE(a);
 int valid=sequence110(p,t,a)&&project111(p,t,a->hidden[N110-1]);free(a);REQUIRE(valid);
#ifndef TRIA_COMPARE
 puts("]}");
#endif
 return 1;
}
#include <stdatomic.h>
#ifdef _WIN32
#define READ_FN DWORD WINAPI
#define WAIT_FEED() Sleep(1)
#else
#include <pthread.h>
#include <unistd.h>
#define READ_FN void *
#define WAIT_FEED() usleep(1000)
#endif
#define CHUNK108 (4u<<20)
static atomic_size_t ready;
static READ_FN feed(void *arg){
 unsigned char *buf=arg;
 for(size_t pos=0;pos<SIZE108;){
  size_t n=SIZE108-pos;if(n>CHUNK108)n=CHUNK108;
  if(fread(buf+pos,1,n,weights)!=n)goto fail;
  pos+=n;
  if(pos==SIZE108&&(fgetc(weights)!=EOF||ferror(weights)))goto fail;
  atomic_store_explicit(&ready,pos,memory_order_release);
 }
 return 0;
fail:
 atomic_store_explicit(&ready,SIZE_MAX,memory_order_release);
 return 0;
}
static int load(unsigned char *buf){
 unsigned char digest[32];char hex[65];
#ifdef _WIN32
 BCRYPT_ALG_HANDLE alg=NULL;BCRYPT_HASH_HANDLE hash=NULL;
 REQUIRE(_setmode(_fileno(weights),_O_BINARY)>=0);
 REQUIRE(!BCryptOpenAlgorithmProvider(&alg,BCRYPT_SHA256_ALGORITHM,NULL,0));
 REQUIRE(!BCryptCreateHash(alg,&hash,NULL,0,NULL,0,0));
#else
 EVP_MD_CTX *ctx=EVP_MD_CTX_new();REQUIRE(ctx&&EVP_DigestInit_ex(ctx,EVP_sha256(),NULL));
#endif
#ifdef _WIN32
 HANDLE reader=CreateThread(NULL,0,feed,buf,0,NULL);REQUIRE(reader!=NULL);
#else
 pthread_t reader;REQUIRE(!pthread_create(&reader,NULL,feed,buf));
#endif
 int ok=1;
 for(size_t pos=0;pos<SIZE108;){
  size_t n=SIZE108-pos;if(n>CHUNK108)n=CHUNK108;
  size_t end;
  while((end=atomic_load_explicit(&ready,memory_order_acquire))<pos+n){WAIT_FEED();}
  if(end==SIZE_MAX){ok=0;break;}
#ifdef _WIN32
  if(BCryptHashData(hash,buf+pos,(ULONG)n,0)){ok=0;break;}
#else
  if(!EVP_DigestUpdate(ctx,buf+pos,n)){ok=0;break;}
#endif
  if((pos+n)*100/SIZE108!=pos*100/SIZE108){fprintf(stderr,"%u\n",(unsigned)((pos+n)*100/SIZE108));fflush(stderr);} pos+=n;
 }
#ifdef _WIN32
 if(WaitForSingleObject(reader,INFINITE)!=WAIT_OBJECT_0)exit(2);
 CloseHandle(reader);
#else
 if(pthread_join(reader,NULL))exit(2);
#endif
 REQUIRE(ok);
#ifdef _WIN32
 REQUIRE(!BCryptFinishHash(hash,digest,32,0));BCryptDestroyHash(hash);BCryptCloseAlgorithmProvider(alg,0);
#else
 unsigned len;REQUIRE(EVP_DigestFinal_ex(ctx,digest,&len)&&len==32);EVP_MD_CTX_free(ctx);
#endif
 for(int i=0;i<32;i++)sprintf(hex+i*2,"%02x",digest[i]);
 REQUIRE(!strcmp(hex,"38854de649212dc2761006b75afbc41412e7531f763c3ff965bd31f969bb14f3"));
 Tensor tab[COUNT]={0};
 tables113();fma119=accelerated&&__builtin_cpu_supports("fma");return directory(buf,SIZE108,tab)&&(weights==stdin?probe(buf+DATA108,tab):serve112(buf+DATA108,tab));
}
int main(int argc,char **argv){
 if(argc>2)return 2;
 weights=stdin;
 if(argc==2&&!strcmp(argv[1],"--resident")){
#ifdef _WIN32
  weights=_fdopen(3,"rb");
#else
  weights=fdopen(3,"rb");
#endif
  if(!weights)return 3;
 }else if(argc==2)country111=argv[1];
 _Static_assert(sizeof(size_t)==8,"64-bit required");
 unsigned char *model=malloc(SIZE108);
 if(!model)return 2;
 const char *threads=getenv("TRIA_THREADS");
 if(weights!=stdin&&threads){
  if(strlen(threads)!=1||threads[0]<'1'||threads[0]>'4'||!start114(threads[0]-'0'))return 4;
 }
 int ok=load(model);shutdown114();drop127();release119();free(model);return ok?0:1;
}