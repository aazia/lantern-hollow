"""Lantern Hollow asset library for Blender (headless). One way to build every asset:
    import lh as L      then  L.tube(...), L.Skeleton(...), L.plan.build(spec) ...
Modules: base (colours, objects, painting, materials, export), mesh (builders), bake (detail
and map bakes), rig (armatures and clips), gen (generator core: lattice morphs, layers,
sockets, kit export), parts (shared parts), dress (clothes, hair, face weights),
plan (body-plan builder).
"""
from .base import *
from .mesh import *
from .bake import *
from .rig import *
from .gen import *
from .parts import *
from .dress import *
from . import plan
