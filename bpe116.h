/* Byte BPE for the pinned 1000 + byte vocabulary. No special-token expansion. */
enum { WORDS=1<<19, PAIRS=1<<20, MAX_BYTES=24576, MAX_IN=4096, MAX_OUT=256 };
static unsigned words[WORDS];
typedef struct {unsigned left,right,rank,token;} Merge;
static Merge pairs[PAIRS];
static const unsigned char *rules;
static size_t rules_len;
static int read_rules(Reader *r){
 uint32_t type;uint64_t count;
 REQUIRE(take(r,&type,4)&&type==8&&take(r,&count,8)&&count==269443);
 rules=r->p;
 for(unsigned i=0;i<count;i++)REQUIRE(str(r,NULL,512));
 rules_len=r->p-rules;return 1;
}
static unsigned lookup112(const unsigned char *p,size_t n,unsigned insert){
 unsigned h=2166136261u;
 for(size_t j=0;j<n;j++)h=(h^p[j])*16777619u;
 for(unsigned k=h&(WORDS-1);;k=(k+1)&(WORDS-1)){
  unsigned id=words[k];
  if(!id){words[k]=insert;return insert;}
  if(dictionary111[id].len==n&&!memcmp(p,dictionary111[id].p,n))return id;
 }
}
static Merge *pair112(unsigned a,unsigned b){
 unsigned h=(a*2654435761u)^(b*2246822519u);
 for(unsigned k=h&(PAIRS-1);;k=(k+1)&(PAIRS-1)){
  Merge *m=pairs+k;
  if(!m->rank||(m->left==a&&m->right==b))return m;
 }
}
static int init112(void){
 REQUIRE(rules);
 for(unsigned i=1000;i<VOCAB111;i++)lookup112(dictionary111[i].p,dictionary111[i].len,i);
 Reader r={rules,rules_len};
 for(unsigned rank=1;rank<=269443;rank++){
  unsigned char key[512];uint64_t n;
  REQUIRE(take(&r,&n,8)&&n<sizeof(key)&&take(&r,key,n));
  unsigned char *sp=memchr(key,' ',n);REQUIRE(sp);
  size_t split=sp-key;
  unsigned a=lookup112(key,split,0),b=lookup112(sp+1,n-split-1,0);
  memmove(sp,sp+1,n-split-1);
  unsigned c=lookup112(key,n-1,0);
  if(a&&b&&c){
   Merge *m=pair112(a,b);
   if(!m->rank)*m=(Merge){a,b,rank,c};
  }
 }
 return !r.left;
}
static int digit112(unsigned c){
 if(c>='0'&&c<='9')return c-'0';
 if(c>='a'&&c<='f')return c-'a'+10;
 return -1;
}
static int encode112(const char *line,unsigned *tokens,unsigned *len){
 unsigned count=0,total=0;
 while(*line){
  unsigned v[8192],n=0;
  while(*line&&*line!=' '){
   int a=digit112(*line++);REQUIRE(a>=0&&*line);
   int b=digit112(*line++);REQUIRE(b>=0&&n<8192&&++total<=MAX_BYTES);
   v[n++]=1000+16*a+b;
  }
  REQUIRE(n);
  if(*line)line++;
  while(n>1){
   Merge *best=NULL;unsigned pos=0;
   for(unsigned j=0;j+1<n;j++){
    Merge *m=pair112(v[j],v[j+1]);
    if(m->rank&&(!best||m->rank<best->rank)){best=m;pos=j;}
   }
   if(!best)break;
   v[pos]=best->token;
   memmove(v+pos+1,v+pos+2,(n-pos-2)*sizeof(unsigned));n--;
  }
  REQUIRE(count+n<=MAX_IN);
  memcpy(tokens+count,v,n*sizeof(unsigned));count+=n;
 }
 *len=count;return count>0;
}
static int decode112(unsigned id){
 REQUIRE(id>=1000&&id<VOCAB111);
 Piece111 t=dictionary111[id];
 for(size_t j=0;j<t.len;){
  unsigned byte=0;
  for(;byte<256;byte++){
   Piece111 b=dictionary111[1000+byte];
   if(b.len&&b.len<=t.len-j&&!memcmp(b.p,t.p+j,b.len)){j+=b.len;break;}
  }
  REQUIRE(byte<256);printf("%02x",byte);
 }
 return 1;
}