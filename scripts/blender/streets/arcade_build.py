"""Build the ground-floor kit and stage four different stores."""
from pathlib import Path
import os
import sys

HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE),str(HERE.parent)]
import bpy
from actors import studio
from studio import clear, export, xyz
from islands import stand, ISLANDS
from arcade import address, wordmark, TRADES, TITLES
from stockroom import rack, counter, settee, table, plinth, hotelcart, cap, STOCK


def build():
    clear()
    shops=[]
    for i,(style,words) in enumerate(TRADES.items()):
        x=(i-1.5)*15.4
        shops.append(address(style,(x,0,-3)))
        for j,name in enumerate(words.split()):
            shops.append(wordmark(name,(x,3.703+j*1.28,3.417)))
    for j,name in enumerate(TITLES):
        shops.append(wordmark(name,((j-2)*9,12.015,2),True))
    for i,products in enumerate(STOCK):
        shops.append(rack(products,((i-2.5)*5,0,7.7)))
    shops.extend([counter((-22,0,9)),table((-17,0,9)),settee((17,0,8)),
                  plinth((20,0,8)),plinth((22,0,8),True),
                  hotelcart((-26,0,7),True),hotelcart((25,0,8),False),
                  cap((0,0,-19))])
    for i,name in enumerate(ISLANDS):
        shops.append(stand(name,((i-5)*3.8,0,11.4)))
    for model in shops:
        model.build()
        used={col for part in model.layers.values() for col in part.colors}
        model.palette={k:v for k,v in model.palette.items() if k in used}
    export(shops,'studio-arcade.js',precision=1000)
    cam,point=studio()
    sc=bpy.context.scene
    sc.name='Bayline trade district'
    for o in sc.objects:
        if o.type=='LIGHT':
            o.location*=14
            o.data.size*=13
            o.data.energy*=111
            point(o,(0,3,1))
    bpy.data.objects['Backdrop'].scale=(3,3,3)
    cam.location=xyz((13,21,68))
    point(cam,(0,5,0))
    cam.data.type='ORTHO'
    cam.data.ortho_scale=68
    sc.render.resolution_x=1960
    sc.render.resolution_y=782
    bpy.context.preferences.filepaths.save_version=0
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-arcade.blend'),compress=True)


if __name__=='__main__':
    build()
