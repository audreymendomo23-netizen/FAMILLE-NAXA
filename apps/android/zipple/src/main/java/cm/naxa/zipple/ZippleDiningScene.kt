package cm.naxa.zipple

import android.app.ActivityManager
import android.content.Context
import android.opengl.GLES20.*
import android.opengl.GLSurfaceView
import android.opengl.Matrix
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import java.io.DataInputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import java.security.MessageDigest
import java.text.Normalizer
import java.util.zip.GZIPInputStream
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

// Only the identity of a local illustration crosses the rendering boundary.
internal data class DiningModel(val key:String,val digest:String)
internal class DiningLibrary(private val entries:Map<String,DiningModel>){
    fun model(name:String):DiningModel?{
        val normalized=Normalizer.normalize(name,Normalizer.Form.NFD)
            .replace(Regex("[\\u0300-\\u036f]"),"").lowercase().replace("œ","oe")
            .replace(Regex("[^a-z0-9]+")," ").trim()
        return entries[normalized]
    }
}

@Composable internal fun rememberDiningLibrary():DiningLibrary? {
    val app=LocalContext.current.applicationContext
    DisposableEffect(app){
        val callbacks=object:android.content.ComponentCallbacks2{
            override fun onConfigurationChanged(config:android.content.res.Configuration){}
            override fun onLowMemory(){DiningGeometry.clear()}
            override fun onTrimMemory(level:Int){
                if(level>=android.content.ComponentCallbacks2.TRIM_MEMORY_UI_HIDDEN||level==android.content.ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL)DiningGeometry.clear()
            }
        }
        app.registerComponentCallbacks(callbacks)
        onDispose{app.unregisterComponentCallbacks(callbacks)}
    }
    val library by produceState<DiningLibrary?>(null,app){
        value=withContext(Dispatchers.IO){
            runCatching {
                val manager=app.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
                require(manager.deviceConfigurationInfo.reqGlEsVersion>=0x20000 && !manager.isLowRamDevice)
                val root=JSONObject(app.assets.open("dining/models.json").bufferedReader().use{it.readText()})
                val models=root.rows("assets").associate{it.getString("key") to it.getString("sha256")}
                val aliases=root.getJSONObject("catalog")
                DiningLibrary(aliases.keys().asSequence().associateWith{label->
                    val key=aliases.getString(label)
                    require(key.matches(Regex("[a-z-]+")))
                    DiningModel(key,models.getValue(key))
                })
            }.getOrNull()
        }
    }
    return library
}

// A surface of revolution for the porcelain, independent of the ordered product.
private val rim = arrayOf(
    0f to -.024f,.31f to -.024f,.49f to -.023f,.56f to -.017f,
    .62f to .005f,.69f to .052f,.735f to .068f,.749f to .064f,
    .75f to .053f,.72f to .025f,.57f to -.058f,.39f to -.083f,0f to -.084f
)
private const val slices=72
private fun porcelain(out:FloatBuffer){
    for(r in 1 until rim.size){
        val dr=rim[r].first-rim[r-1].first
        val dy=rim[r].second-rim[r-1].second
        fun put(index:Int,j:Int){
            val angle=j*2*Math.PI/slices
            val c=kotlin.math.cos(angle).toFloat()
            val s=kotlin.math.sin(angle).toFloat()
            val (radius,height)=rim[index]
            // Negative red is reserved for the dish material, never a product.
            out.put(radius*c).put(height).put(radius*s)
            out.put(-1f).put(radius).put(height)
            out.put(-dy*c).put(dr).put(-dy*s)
        }
        for(j in 0 until slices){
            put(r-1,j);put(r,j);put(r,j+1)
            put(r-1,j);put(r,j+1);put(r-1,j+1)
        }
    }
}

// Same porcelain for every dish. Generate once on the geometry worker, then copy in bulk.
private val plateVertices by lazy {
    FloatArray((rim.size-1)*slices*6*9).also{porcelain(FloatBuffer.wrap(it))}
}

// Only immutable, packaged illustration buffers are eligible. Never cache order data.
internal object DiningGeometry {
    private const val limit=4*1024*1024
    private val cache=object:android.util.LruCache<DiningModel,FloatBuffer>(limit){
        override fun sizeOf(key:DiningModel,value:FloatBuffer)=value.capacity()*4
    }
    @Synchronized fun load(context:Context,model:DiningModel):FloatBuffer{
        val data=cache.get(model)?:geometry(context,model).also{cache.put(model,it)}
        return data.duplicate()
    }
    fun clear()=cache.evictAll()
    fun bytes()=cache.size()
}

private fun geometry(context:Context,model:DiningModel):FloatBuffer {
    val bytes=context.assets.open("dining/"+model.key+".zmesh").use{it.readBytes()}
    val sha=MessageDigest.getInstance("SHA-256").digest(bytes).joinToString(""){"%02x".format(it)}
    require(sha==model.digest){"Unexpected geometry digest"}
    return DataInputStream(GZIPInputStream(bytes.inputStream(),16384).buffered(32768)).use{input->
        val count=input.readUnsignedShort()
        val size=input.readUnsignedShort()
        require(count>3 && size in 3..60000 && size%3==0)
        val points=FloatArray(count*6){if(it%6<3)input.readShort()/16000f else input.readUnsignedByte()/255f}
        // Avoid one native buffer write per component and unused space for degenerate faces.
        val out=FloatBuffer.allocate(size*9)
        repeat(size/3){
            val a=input.readUnsignedShort()*6
            val b=input.readUnsignedShort()*6
            val c=input.readUnsignedShort()*6
            val x=points[b]-points[a];val y=points[b+1]-points[a+1];val z=points[b+2]-points[a+2]
            val u=points[c]-points[a];val v=points[c+1]-points[a+1];val w=points[c+2]-points[a+2]
            val nx=y*w-z*v;val ny=z*u-x*w;val nz=x*v-y*u
            if(nx*nx+ny*ny+nz*nz>1e-16f){
                out.put(points,a,6).put(nx).put(ny).put(nz)
                out.put(points,b,6).put(nx).put(ny).put(nz)
                out.put(points,c,6).put(nx).put(ny).put(nz)
            }
        }
        require(out.position()>0 && input.read()==-1)
        val plate=plateVertices
        val packed=ByteBuffer.allocateDirect((out.position()+plate.size)*4).order(ByteOrder.nativeOrder()).asFloatBuffer()
        packed.put(out.array(),0,out.position()).put(plate)
        packed.flip()
        packed.asReadOnlyBuffer()
    }
}

private data class Camera(val angle:Float=0f,val pitch:Float=32f,val zoom:Float=1f)
private class DishRenderer(private val meshes:List<FloatBuffer>,private val fail:()->Unit):GLSurfaceView.Renderer {
    @Volatile var camera=Camera()
    @Volatile var separation=0f
    private var program=0
    private val projection=FloatArray(16)
    private val world=FloatArray(16)
    private val mvp=FloatArray(16)
    private val status=IntArray(1)
    private var transform=0
    private var rotation=0
    private fun shader(kind:Int,code:String):Int {
        val id=glCreateShader(kind)
        glShaderSource(id,code);glCompileShader(id);glGetShaderiv(id,GL_COMPILE_STATUS,status,0)
        check(status[0]!=0){glGetShaderInfoLog(id)}
        return id
    }
    override fun onSurfaceCreated(gl:GL10?,config:EGLConfig?){
        try{
            glGetError() // discard any pre-existing EGL initialization error
            program=glCreateProgram()
            val vs=shader(GL_VERTEX_SHADER,"""
                attribute vec3 pos; attribute vec3 pigment; attribute vec3 normal;
                uniform mat4 mvp; uniform mat4 world;
                varying mediump vec3 tint;
                varying mediump vec3 localPoint;
                varying mediump float plate;
                void main(){
                  vec3 n=normalize((world*vec4(normal,0.)).xyz);
                  float light=abs(dot(n,normalize(vec3(-0.4,0.8,0.55))));
                  float shine=pow(abs(dot(n,normalize(vec3(-0.3,0.4,1.0)))),18.);
                  localPoint=pos;
                  plate=step(pigment.r,-0.5);
                  tint=pigment*(0.63+0.62*light)+vec3(0.12*shine);
                  if(plate>0.5){
                    float contact=smoothstep(.23,.61,pigment.g);
                    tint=vec3(.99,.97,.92)*(.77+.23*contact)*(.86+.15*light)+.09*shine;
                    if(pigment.g>.70&&pigment.g<.725)tint=vec3(.12,.23,.39);
                  }
                  gl_Position=mvp*vec4(pos,1.);
                }
            """)
            val fs=shader(GL_FRAGMENT_SHADER,"""
                precision mediump float;
                varying mediump vec3 tint;
                varying mediump vec3 localPoint;
                varying mediump float plate;
                float grain(vec3 p){
                  vec3 q=fract(floor(p)*vec3(.1031,.11369,.13787));
                  q+=dot(q,q.yzx+3.17);
                  return fract((q.x+q.y)*q.z);
                }
                void main(){
                  vec3 rgb=tint;
                  if(plate<0.5){
                    float textureValue=.6*grain(localPoint*86.)+.4*grain(localPoint*157.);
                    rgb*=.76+.48*textureValue;
                  }
                  gl_FragColor=vec4(rgb,1.);
                }
            """)
            glAttachShader(program,vs);glAttachShader(program,fs)
            glLinkProgram(program);glDeleteShader(vs);glDeleteShader(fs)
            glGetProgramiv(program,GL_LINK_STATUS,status,0);check(status[0]!=0){glGetProgramInfoLog(program)}
            glUseProgram(program);glEnable(GL_DEPTH_TEST)
            transform=glGetUniformLocation(program,"mvp");rotation=glGetUniformLocation(program,"world")
            val buffer=IntArray(1)
            glGenBuffers(1,buffer,0);glBindBuffer(GL_ARRAY_BUFFER,buffer[0])
            val bytes=meshes.sumOf{it.limit()*4}
            glBufferData(GL_ARRAY_BUFFER,bytes,null,GL_STATIC_DRAW)
            var offset=0
            for(mesh in meshes){
                mesh.position(0)
                glBufferSubData(GL_ARRAY_BUFFER,offset,mesh.limit()*4,mesh)
                offset+=mesh.limit()*4
            }
            listOf("pos","pigment","normal").forEachIndexed{i,name->
                val loc=glGetAttribLocation(program,name)
                glEnableVertexAttribArray(loc);glVertexAttribPointer(loc,3,GL_FLOAT,false,36,12*i)
            }
            check(glGetError()==GL_NO_ERROR)
        }catch(e:Exception){android.util.Log.e("ZippleGL","Surface unavailable",e);program=0;fail()}
    }
    override fun onSurfaceChanged(gl:GL10?,w:Int,h:Int){
        glViewport(0,0,w,h)
        Matrix.perspectiveM(projection,0,43f,w.coerceAtLeast(1).toFloat()/h.coerceAtLeast(1),.1f,10f)
    }
    override fun onDrawFrame(gl:GL10?){
        if(program==0)return
        val pose=camera
        glUseProgram(program)
        glClearColor(.90f,.93f,.98f,1f);glClear(GL_COLOR_BUFFER_BIT or GL_DEPTH_BUFFER_BIT)
        val spread=separation
        val n=meshes.size
        var first=0
        for(index in meshes.indices){
            val mesh=meshes[index]
            Matrix.setIdentityM(world,0)
            Matrix.translateM(world,0,0f,0f,-2.15f/pose.zoom)
            Matrix.rotateM(world,0,pose.pitch,1f,0f,0f)
            Matrix.rotateM(world,0,pose.angle,0f,1f,0f)
            if(n>1){
                val cols=minOf(3,if(n==4)2 else n)
                val row=index/cols
                val width=minOf(cols,n-row*cols)
                val x=(index%cols-(width-1)/2f)*1.65f
                val z=if(n<=cols)0f else (row-.5f)*1.65f
                val scale=if(cols==2).367f else .266f
                Matrix.scaleM(world,0,scale,scale,scale)
                Matrix.translateM(world,0,x*(1f+.13f*spread),spread*(index%cols)*.52f,z*(1f+.13f*spread))
            }
            Matrix.translateM(world,0,0f,-.09f,0f)
            Matrix.multiplyMM(mvp,0,projection,0,world,0)
            glUniformMatrix4fv(transform,1,false,mvp,0);glUniformMatrix4fv(rotation,1,false,world,0)
            glDrawArrays(GL_TRIANGLES,first,mesh.limit()/9)
            first+=mesh.limit()/9
        }
        val error=glGetError()
        if(error!=GL_NO_ERROR){android.util.Log.e("ZippleGL","Draw error $error");program=0;fail()}
    }
}

private class DishView(ctx:Context,mesh:List<FloatBuffer>,fail:()->Unit):GLSurfaceView(ctx){
    private val scene=DishRenderer(mesh){post{fail()}}
    private var x=0f
    private var y=0f
    private val pinch=ScaleGestureDetector(ctx,object:ScaleGestureDetector.SimpleOnScaleGestureListener(){
        override fun onScale(detector:ScaleGestureDetector):Boolean{move(scale=detector.scaleFactor);return true}
    })
    init {
        setEGLContextClientVersion(2)
        setRenderer(scene)
        renderMode=RENDERMODE_WHEN_DIRTY
    }
    fun separate(amount:Float){
        scene.separation=amount.coerceIn(0f,1f)
        requestRender()
    }
    fun move(turn:Float=0f,tilt:Float=0f,scale:Float=1f,top:Boolean=false,reset:Boolean=false){
        val p=scene.camera
        scene.camera=if(reset)Camera() else Camera((p.angle+turn)%360f,if(top)90f else (p.pitch+tilt).coerceIn(5f,90f),(p.zoom*scale).coerceIn(.7f,1.65f))
        requestRender()
    }
    override fun onTouchEvent(e:MotionEvent):Boolean{
        pinch.onTouchEvent(e)
        when(e.actionMasked){
            MotionEvent.ACTION_DOWN -> parent?.requestDisallowInterceptTouchEvent(true)
            MotionEvent.ACTION_MOVE -> if(e.pointerCount==1)move((e.x-x)*.48f,(e.y-y)*.32f)
            MotionEvent.ACTION_UP,MotionEvent.ACTION_CANCEL -> parent?.requestDisallowInterceptTouchEvent(false)
        }
        val index=if(e.actionMasked==MotionEvent.ACTION_POINTER_UP&&e.actionIndex==0&&e.pointerCount>1)1 else 0
        x=e.getX(index);y=e.getY(index)
        return true
    }
}

@Composable internal fun DiningPreview(name:String,model:DiningModel,en:Boolean){
    SceneWindow(name,listOf(model),en,false)
}

// Read-only projection. The cart remains the only owner of quantities and amounts.
@Composable internal fun BasketScenes(lines:List<Pair<String,Int>>,en:Boolean){
    if(lines.isEmpty())return
    val library=rememberDiningLibrary()?:return
    val mapped=remember(lines,library){lines.mapNotNull{(name,qty)->library.model(name)?.let{Triple(name,qty,it)}}}
    if(mapped.isEmpty())return
    val trays=mapped.chunked(6)
    var page by remember(lines){mutableIntStateOf(0)}
    if(trays.size>1)DiningFilterRail(trays.indices.map{it.toString() to (if(en)"Tray " else "Plateau ")+(it+1)},page.toString()){page=it.toInt()}
    val tray=trays[page]
    val label=tray.joinToString(" · "){(name,qty,_)->"$qty × $name"}
    if(mapped.size<lines.size)Text(if(en)"Some items have no model. All items are listed below." else "Certains articles sont sans modèle. Le détail complet figure ci-dessous.")
    key(tray){SceneWindow(label,tray.map{it.third},en,true)}
}

@Composable private fun SceneWindow(name:String,models:List<DiningModel>,en:Boolean,basket:Boolean){
    val ctx=LocalContext.current
    var show by remember(models,name){mutableStateOf(false)}
    TextButton(onClick={show=true}){Text(if(basket){if(en)"View tray in 3D" else "Voir le plateau en 3D"}else if(en)"Illustrative 3D view" else "Aperçu 3D illustratif")}
    if(!show)return
    Dialog(onDismissRequest={show=false}){
        var failed by remember{mutableStateOf(false)}
        var view by remember{mutableStateOf<DishView?>(null)}
        var apart by remember{mutableStateOf(false)}
        val separation=remember{androidx.compose.animation.core.Animatable(0f)}
        LaunchedEffect(view,apart){
            val target=view?:return@LaunchedEffect
            val next=if(apart)1f else 0f
            if(!android.animation.ValueAnimator.areAnimatorsEnabled()){
                separation.snapTo(next)
                target.separate(next)
            }else if(separation.value!=next){
                separation.animateTo(next,androidx.compose.animation.core.tween(320)){target.separate(value)}
            }
        }
        val mesh by produceState<List<FloatBuffer>?>(null,models){
            val result=withContext(Dispatchers.IO){runCatching{require(models.size in 1..6);val cache=mutableMapOf<DiningModel,FloatBuffer>();models.map{m->cache.getOrPut(m){DiningGeometry.load(ctx.applicationContext,m)}}}.onFailure{android.util.Log.e("ZippleGL","Geometry unavailable",it)}.getOrNull()}
            value=result;failed=result==null
        }
        Surface(shape=MaterialTheme.shapes.extraLarge){
            Column(Modifier.verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
                Text(name,style=MaterialTheme.typography.titleLarge)
                Text(if(basket){if(en)"One illustration per item, regardless of quantity." else "Une illustration par article, quelle que soit la quantité."}else if(en)"Illustration only. Actual serving may differ." else "Illustration uniquement. La portion servie peut différer.")
                val ready=mesh
                when{
                    failed->Text(if(en)"3D unavailable" else "Vue 3D indisponible")
                    ready==null->LinearProgressIndicator(Modifier.fillMaxWidth())
                    else->{
                        AndroidView(factory={c->DishView(c,ready){failed=true}.also{view=it}},modifier=Modifier.fillMaxWidth().aspectRatio(1.12f).testTag("dining-volume"))
                        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceEvenly){
                            TextButton(onClick={view?.move(turn=-30f)}){Text(if(en)"Left" else "Gauche")}
                            TextButton(onClick={view?.move(turn=30f)}){Text(if(en)"Right" else "Droite")}
                            TextButton(onClick={view?.move(top=true)}){Text(if(en)"Top" else "Dessus")}
                        }
                        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceEvenly){
                            TextButton(onClick={view?.move(scale=.85f)}){Text("Zoom −")}
                            TextButton(onClick={view?.move(scale=1.15f)}){Text("Zoom +")}
                        }
                        if(models.size>1)TextButton(onClick={apart=!apart}){
                            Text(if(apart){if(en)"Assemble" else "Réassembler"}else if(en)"Exploded view" else "Vue éclatée")
                        }
                        TextButton(onClick={apart=false;view?.move(reset=true)}){Text(if(en)"Reset" else "Recentrer")}
                    }
                }
                Button(onClick={show=false},modifier=Modifier.fillMaxWidth()){Text(if(basket){if(en)"Back to basket" else "Retour au panier"}else if(en)"Back to menu" else "Retour à la carte")}
            }
        }
    }
}
