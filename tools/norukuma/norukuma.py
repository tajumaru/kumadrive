"""Run with Blender 5.2 -b --factory-startup -P norukuma.py in a fresh scene."""
import bpy as b
import numpy as np
from random import Random
from math import sin,cos,pi
from mathutils import Vector
from pathlib import Path
out=Path(__file__).resolve().parent
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
def color(h):
    return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1,)
def mat(name,h):
    m=b.data.materials.new(name)
    m.diffuse_color=color(h)
    m.use_nodes=True
    p=m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value=m.diffuse_color
    p.inputs['Roughness'].default_value=.82
    p.inputs['Specular IOR Level'].default_value=.12
    return m
fur=mat('Sky','76D5F6')
# Seamless layers of short, slightly wavy fibres, packed into the GLB.
def plush():
    rng=np.random.default_rng(12)
    y,x=np.indices((128,128))
    def noise(w,h):
        field=rng.standard_normal((h,w))
        u,v=x*w/128,y*h/128
        i,j=u.astype(int),v.astype(int)
        return sum(field[(j+b)%h,(i+a)%w]*abs(1-a-(u-i))*abs(1-b-(v-j))
                   for a in range(2) for b in range(2))
    drift=noise(9,8)
    x=x+2*drift
    shade=1+.10*noise(22,18)+.16*noise(75,32)+.07*noise(128,92)
    pixels=np.ones((128,128,4),dtype=np.float32)
    pixels[:,:,:3]=np.clip(shade[:,:,None]*[118,213,246]/255,0,1)
    img=b.data.images.new('Plush',128,128,alpha=False)
    img.pixels.foreach_set(pixels.ravel())
    img.pack()
    tree=fur.node_tree
    tex=tree.nodes.new('ShaderNodeTexImage')
    tex.image=img
    tree.links.new(tex.outputs['Color'],tree.nodes['Principled BSDF'].inputs['Base Color'])
plush()
tuft=mat('Fluff','82D9F8')
rng=Random(42)

# Short tapered tips follow the smooth shading of the underlying sphere.
def fluff(o,size,count):
    verts,faces,normals=[],[],[]
    for i in range(count):
        z=rng.uniform(-1,1)
        a=rng.random()*2*pi
        r=(1-z*z)**.5
        n=Vector((r*cos(a),r*sin(a),z))
        # Leave the face, inner ears and belly clear of protruding tips.
        if o.name.startswith(("Head","Ear","Body")) and n.y < -.42:
            continue
        center=Vector([v*t for v,t in zip(n,size)])
        normal=Vector([v/t for v,t in zip(n,size)]).normalized()
        down=Vector((0,0,-1))
        across=Vector((-sin(a),cos(a),0))
        lean=(down-normal*down.dot(normal)+across*rng.uniform(-.8,.8)).normalized()
        width=normal.cross(lean)*rng.uniform(.005,.011)
        base=center-normal*.0025
        tip=center+normal*rng.uniform(.004,.010)+lean*.012
        if tip.z+o.location.z<.015:continue
        k=len(verts)
        verts.extend((base-width,base+width,tip))
        normals.extend([normal]*3)
        faces.append((k,k+2,k+1))
    mesh=b.data.meshes.new('Tips')
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    for f in mesh.polygons:f.use_smooth=True
    mesh.normals_split_custom_set_from_vertices(normals)
    tips=b.data.objects.new('Tips',mesh)
    s.collection.objects.link(tips)
    tips.location=o.location
    tips.rotation_euler=o.rotation_euler
    mesh.materials.append(tuft)

cream=mat('Vanilla','FFF1D2')
white=mat('Snow','FFFFFC')
pink=mat('Blush','FFA7B5')
black=mat('Ink','171527')
red=mat('Cherry','EF1835')
navy=mat('Headset','233759')
blue=mat('Cup','3867A0')
mint=mat('Rain','86F5EF')
def finish(name,m):
    o=b.context.object
    o.name=name
    o.data.materials.append(m)
    for f in o.data.polygons:f.use_smooth=True
    return o
def ball(name,m,pos,size,n=12,r=8,tilt=0):
    b.ops.mesh.primitive_uv_sphere_add(segments=n,ring_count=r,location=pos)
    o=finish(name,m)
    o.scale=size
    o.rotation_euler.y=tilt
    if m==fur:
        for loop in o.data.uv_layers.active.data:
            loop.uv.x*=round(2*pi*size[0]/.37)
            loop.uv.y*=max(1,round(pi*size[2]/.37))
        fluff(o,size,dict(Head=450,Body=140,Paw=42,Arm=45,Ear=55)[name])
    return o
ball('Head',fur,(0,0,.584),(.335,.254,.277),24,16)
ball('Face',cream,(0,-.123,.565),(.278,.169,.260),24,14)
ball('Body',fur,(0,0,.233),(.202,.16,.197),16,12)
ball('Belly',white,(0,-.112,.219),(.132,.073,.133),20,12)
ball('Nose',red,(0,-.293,.55),(.024,.017,.019))
for d in (-1,1):
    ball('Eye',black,(d*.106,-.280,.566),(.014,.009,.022),10,8)
    ball('Cheek',pink,(d*.175,-.251,.517),(.039,.009,.032)).rotation_euler.z=d*.43
    ball('Paw',fur,(d*.099,-.035,.075),(.092,.118,.075))
    ball('Arm',fur,(d*.195,-.012,.225),(.066,.077,.124),12,8,-d*.34)
    ball('Ear',fur,(d*.228,0,.795),(.102,.074,.105),16,10)
    ball('Inner ear',cream,(d*.231,-.051,.8),(.065,.03,.067))
    ball('Cushion',navy,(d*.321,0,.581),(.057,.124,.132),16,10)
    ball('Shell',blue,(d*.356,0,.581),(.044,.109,.116),16,10)
    ball('Badge',navy,(d*.382,0,.581),(.023,.088,.095))
    drop=ball('Droplet',mint,(d*.404,0,.568),(.009,.041,.042))
    for v in drop.data.vertices:
        z=v.co.z
        if z>0:
            v.co.xy=v.co.xy*(1-.55*z*z)
            v.co.z+=.63*z**4
# Elliptical arch with rounded cross section
verts=[]
faces=[]
for i in range(25):
    a=pi*i/24
    for j in range(8):
        u=j*pi/4
        verts.append(((.344+.018*cos(u))*cos(a),.042*sin(u),.583+(.298+.018*cos(u))*sin(a)))
        if i:
            k=8*i+j
            l=8*i+(j+1)%8
            faces.append((k-8,l-8,l,k))
mesh=b.data.meshes.new('Band')
mesh.from_pydata(verts,[],faces)
obj=b.data.objects.new('Band',mesh)
s.collection.objects.link(obj)
obj.data.materials.append(navy)
for f in mesh.polygons:f.use_smooth=True
b.ops.object.select_all(action='SELECT')
b.context.view_layer.objects.active=b.data.objects['Head']
b.ops.object.join()
model=b.context.object
model.name='Norukuma'
b.ops.object.transform_apply(location=True,rotation=True,scale=True)
b.ops.export_scene.gltf(filepath=str(out.parents[1]/'models'/'norukuma.glb'),export_texcoords=True,use_selection=True,export_materials='EXPORT')
s.render.engine='CYCLES'
s.cycles.samples=10
s.cycles.use_denoising=True
s.render.resolution_x=s.render.resolution_y=600
s.render.resolution_percentage=100
s.view_settings.exposure=-.48
s.view_settings.view_transform='Standard'
s.world=b.data.worlds.new('Studio')
s.world.color=(.61,.68,.8)
def aim(o):
    o.rotation_euler=(Vector((0,0,.45))-o.location).to_track_quat('-Z','Y').to_euler()
for pos,power in [((-1,-2,3),85),((1,1,2),55)]:
    b.ops.object.light_add(type='AREA',location=pos)
    light=b.context.object
    light.data.energy=power
    light.data.shape='DISK'
    light.data.size=2
    aim(light)
b.ops.object.camera_add()
s.camera=c=b.context.object
c.data.type='ORTHO'
c.data.ortho_scale=1.06
for name,pos in [('front',(0,-3,.45)),('side',(3,0,.45)),('back',(0,3,.45))]:
    c.location=pos
    aim(c)
    s.render.filepath=str(out/(name+'.png'))
    b.ops.render.render(write_still=True)
