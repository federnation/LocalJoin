/* Vocabulary pieces point into the verified private GGUF buffer. */
enum { VOCAB111=131072, TOP111=5 };
typedef struct {const unsigned char *p;size_t len;} Piece111;
typedef struct {int id;double logit;} Choice111;
static Piece111 dictionary111[VOCAB111];
static unsigned prompt111[5]={42,0,131071,42,1};
static const char *country111="France";

static int vocabulary111(Reader *r){
 uint32_t type;uint64_t n;
 REQUIRE(take(r,&type,4)&&type==8&&take(r,&n,8)&&n==VOCAB111);
 for(unsigned i=0;i<VOCAB111;i++){
  uint64_t len;
  REQUIRE(take(r,&len,8)&&len<=4096&&len<=r->left);
  dictionary111[i]=(Piece111){r->p,len};
  REQUIRE(take(r,NULL,len));
 }
 return 1;
}
static int prompt_ids111(void){
 if(!strcmp(country111,"sequence"))return 1;
 const char *countries[]={"France","Italy","Japan","Germany","Spain"};
 int allowed=0;
 for(unsigned i=0;i<5;i++)allowed|=!strcmp(country111,countries[i]);
 REQUIRE(allowed);
 const char *words[]={"The","capital","of",country111,"is"};
 for(unsigned i=0;i<5;i++){
  char key[64];int n=snprintf(key,sizeof(key),"%s%s",i?"\xc4\xa0":"",words[i]);
  unsigned j=0;
  for(;j<VOCAB111;j++)if(dictionary111[j].len==(size_t)n&&!memcmp(dictionary111[j].p,key,n))break;
  REQUIRE(j<VOCAB111);
  prompt111[i]=j;
 }
 return 1;
}
static void rank111(Choice111 *list,int id,double value){
 for(int i=0;i<TOP111;i++){
  if(value>list[i].logit){
   for(int j=TOP111-1;j>i;j--)list[j]=list[j-1];
   list[i]=(Choice111){id,value};break;
  }
 }
}
#ifndef TRIA_COMPARE
static void print_piece111(Piece111 piece){
 putchar('"');
 size_t i=0;
 if(piece.len>=2&&piece.p[0]==0xc4&&piece.p[1]==0xa0){putchar(' ');i=2;}
 for(;i<piece.len;i++){
  unsigned b=piece.p[i];
  if(b<32)printf("\\u%04x",b);
  else {if(b=='"'||b=='\\')putchar('\\');putchar(b);}
 }
 putchar('"');
}
#endif
static int project111(const unsigned char *p,const Tensor *tab,const double *hidden){
 const Tensor *norm=tab+COUNT-2,*w=tab+COUNT-1;
 REQUIRE(!strcmp(norm->name,"output_norm.weight")&&norm->type==0&&norm->size==D*4);
 REQUIRE(!strcmp(w->name,"output.weight")&&w->rank==2&&w->type==8&&w->dim[0]==D&&w->dim[1]==VOCAB111);
 double x[D],ss=0;
 for(int i=0;i<D;i++)ss+=hidden[i]*hidden[i];
 REQUIRE(isfinite(ss)&&ss>0);
 for(int i=0;i<D;i++)x[i]=hidden[i]*f32(p+norm->off,i)/sqrt(ss/D+1e-5);
 Choice111 top[TOP111];
 for(int i=0;i<TOP111;i++)top[i]=(Choice111){-1,-INFINITY};
 const unsigned char *b=p+w->off;
 for(int token=0;token<VOCAB111;token++){
  double value=0;
  for(int j=0;j<D;j+=32,b+=34){
   double dot=0;
   for(int k=0;k<32;k++)dot+=(int8_t)b[2+k]*x[j+k];
   value+=dot*fp16(b);
  }
  REQUIRE(isfinite(value));rank111(top,token,value);
#ifdef TRIA_COMPARE
  REQUIRE(fwrite(&value,sizeof(value),1,stdout)==1);
#endif
 }
#ifndef TRIA_COMPARE
 printf("],\"prompt\":[%u,%u,%u,%u,%u],\"top\":[",prompt111[0],prompt111[1],prompt111[2],prompt111[3],prompt111[4]);
 for(int i=0;i<TOP111;i++){
  REQUIRE(top[i].id>=0);
  printf("%s{\"id\":%d,\"score\":%.16g,\"piece\":",i?",":"",top[i].id,top[i].logit);
  print_piece111(dictionary111[top[i].id]);putchar('}');
 }
#endif
 return 1;
}