const VERT = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`
const FRAG = `precision highp float;
varying vec2 v;uniform sampler2D t;uniform vec2 res;uniform float heat,flash,k,neg;uniform vec3 tint;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 px=vec2(v.x,1.-v.y)*res/k;
  vec2 bleed=vec2(n(px*.55)-.5,n(px*.55+41.)-.5)*1.5;
  vec2 one=k/res;one.y=-one.y;
  vec2 c=v-.5;
  float mis=.55+heat*2.6+flash*5.;
  vec2 off=vec2(mis,mis*.55);
  vec3 col;
  col.r=texture2D(t,v+(bleed+off)*one).r;
  col.g=texture2D(t,v+bleed*one).g;
  col.b=texture2D(t,v+(bleed-off)*one).b;
  float g1=h(floor(px*1.1)),g2=n(px*.09);
  float lum=dot(col,vec3(.3,.59,.11));
  col*=1.06+.11*(g1-.5)+.08*(g2-.5);
  col+=(step(.99,g1))*.12*(1.-lum);
  float vig=dot(c,c);
  col*=1.-vig*(.5+heat*.4);
  col=mix(col,(1.-col)*vec3(1.,.85,1.),neg);
  col=mix(col,tint,flash*.55);
  gl_FragColor=vec4(col,1.);
}`

/** Final pass: ink bleed, plate misregistration and paper grain over the whole stage. */
export class Press {
  ok = false
  private gl: WebGLRenderingContext | null
  private u: Record<string, WebGLUniformLocation | null> = {}
  private readonly out: HTMLCanvasElement
  constructor(out: HTMLCanvasElement) {
    this.out = out
    const gl = (this.gl = out.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' }))
    if (!gl) return
    out.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.ok = false
    })
    out.addEventListener('webglcontextrestored', () => this.init())
    this.init()
  }
  private init() {
    const gl = this.gl!
    const mk = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      return s
    }
    const prog = gl.createProgram()!
    gl.attachShader(prog, mk(gl.VERTEX_SHADER, VERT))
    gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    for (const n of ['res', 'heat', 'flash', 'k', 'neg', 'tint']) this.u[n] = gl.getUniformLocation(prog, n)
    this.ok = true
  }
  draw(src: HTMLCanvasElement, dpr: number, heat: number, flash: number, neg: number, tint: [number, number, number]) {
    const gl = this.gl!
    gl.viewport(0, 0, this.out.width, this.out.height)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src)
    gl.uniform2f(this.u.res, this.out.width, this.out.height)
    gl.uniform1f(this.u.heat, heat)
    gl.uniform1f(this.u.flash, flash)
    gl.uniform1f(this.u.neg, neg)
    gl.uniform1f(this.u.k, dpr)
    gl.uniform3f(this.u.tint, ...tint)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}
