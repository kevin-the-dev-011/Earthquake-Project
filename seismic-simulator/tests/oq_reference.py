import numpy as np, json, itertools, sys
from openquake.hazardlib.gsim.boore_2014 import BooreEtAl2014
from openquake.hazardlib.gsim.atkinson_boore_2006 import AtkinsonBoore2006Modified2011
from openquake.hazardlib.contexts import simple_cmaker

Ms   = [4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5]
Rs   = [0.5, 3, 8, 15, 30, 60, 100, 200, 400]
V30s = [180, 270, 400, 600, 760, 1100]

def run(gsim, dist_field, rake=None):
    cm = simple_cmaker([gsim], ['PGA'])
    rows = list(itertools.product(Ms, Rs, V30s))
    ctx = cm.new_ctx(len(rows))
    ctx.mag = np.array([r[0] for r in rows]); 
    ctx[dist_field] = np.array([r[1] for r in rows])
    for f in ('rjb','rrup','rhypo','repi'):
        if f in ctx.dtype.names and f != dist_field: ctx[f] = np.array([r[1] for r in rows])
    ctx.vs30 = np.array([r[2] for r in rows], dtype=float)
    if 'rake' in ctx.dtype.names and rake is not None: ctx.rake = rake
    for f,v in (('z1pt0',-999.0),('vs30measured',False),('dip',90.0),('ztor',0.0),('hypo_depth',10.0),('width',10.0)):
        if f in ctx.dtype.names: ctx[f] = v
    mean, sig, tau, phi = cm.get_mean_stds([ctx])
    return [dict(M=r[0], R=r[1], V=r[2], pga=float(np.exp(mean[0,0,i]))) for i,r in enumerate(rows)]

out = {}
for name, rk in (('SS',0.0),('RS',90.0),('NS',-90.0)):
    out['bssa_'+name] = run(BooreEtAl2014(), 'rjb', rake=rk)
out['ab06p'] = run(AtkinsonBoore2006Modified2011(), 'rrup')
json.dump(out, open('oq_reference.json','w'))
print({k: len(v) for k,v in out.items()}, 'sample bssa SS M6.5 R8 V400:', [r['pga'] for r in out['bssa_SS'] if (r['M'],r['R'],r['V'])==(6.5,8,400)])
print('sample AB06p  M6.5 R8 V400:', [r['pga'] for r in out['ab06p'] if (r['M'],r['R'],r['V'])==(6.5,8,400)])
