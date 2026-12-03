"""Validate the recovered control formulas against retail MIPS fragments.

Internal development oracle only; Unicorn is not part of the browser build.
Usage: python tools/reference-flight.py /path/to/extracted/main.bin
Requires unicorn==2.1.4. The source executable stays local.
"""
import json, random, struct, sys
from pathlib import Path
from unicorn import Uc, UC_ARCH_MIPS, UC_MODE_MIPS32, UC_MODE_BIG_ENDIAN
import unicorn.mips_const as reg

image=Path(sys.argv[1]).read_bytes()
def oracle(case):
    uc=Uc(UC_ARCH_MIPS,UC_MODE_MIPS32|UC_MODE_BIG_ENDIAN)
    uc.mem_map(0,0x800000)
    uc.mem_write(0x1ec0,image)
    obj=0x80400000; stack=0x807f0000
    def write(address,fmt,value): uc.mem_write(address&0x1fffffff,struct.pack('>'+fmt,value))
    for offset,key in [(0x14,'yaw'),(0x18,'pitch'),(0x1c,'bank')]:
        write(obj+offset,'f',case[key]);write(stack+0x2e8+offset-8,'f',case[key])
    write(obj+0xac,'f',84)
    write(0x80113098,'h',case['stickX']);write(0x8011309a,'h',case['stickY'])
    write(0x800e1844,'f',0);write(0x800e1870,'f',0)
    uc.reg_write(reg.UC_MIPS_REG_S0,obj);uc.reg_write(reg.UC_MIPS_REG_SP,stack)
    uc.reg_write(reg.UC_MIPS_REG_AT,0x800e0000);uc.reg_write(reg.UC_MIPS_REG_V1,0x8018e3a4)
    uc.reg_write(reg.UC_MIPS_REG_F20,0)
    uc.emu_start(0x8008ff9c,0x80090654,count=10000)
    # Resume after the terrain-clearance constraints, for clearance=84.
    uc.reg_write(reg.UC_MIPS_REG_A0,obj);uc.reg_write(reg.UC_MIPS_REG_A2,stack+0x2c8)
    uc.reg_write(reg.UC_MIPS_REG_A3,0x8018e998);uc.reg_write(reg.UC_MIPS_REG_V0,stack+0x2bc)
    uc.reg_write(reg.UC_MIPS_REG_V1,stack+0x2e8)
    uc.reg_write(reg.UC_MIPS_REG_F16,struct.unpack('>I',struct.pack('>f',5))[0])
    uc.reg_write(reg.UC_MIPS_REG_F18,struct.unpack('>I',struct.pack('>f',360))[0])
    write(0x8018e998,'d',case['dt'])
    uc.emu_start(0x800908e8,0x800909ec,count=10000)
    return {key:struct.unpack('>f',uc.mem_read((obj+offset)&0x1fffffff,4))[0] for offset,key in [(0x14,'yaw'),(0x18,'pitch'),(0x1c,'bank')]}

rng=random.Random(1138)
cases=[dict(yaw=137,pitch=0,bank=0,stickX=x,stickY=y,dt=1/60)for x,y in [(0,0),(80,0),(-80,0),(20,0),(21,0),(0,80),(0,-80)]]
cases += [dict(yaw=rng.uniform(-175,175),pitch=rng.uniform(-25,25),bank=rng.uniform(-65,65),stickX=rng.randint(-80,80),stickY=rng.randint(-80,80),dt=rng.choice([1/30,1/60,1/120]))for _ in range(30)]
for case in cases:case['expected']=oracle(case)
Path('tests/fixtures').mkdir(parents=True,exist_ok=True)
Path('tests/fixtures/flight-reference.json').write_text(json.dumps(cases,indent=2)+'\n')
print(f'Generated {len(cases)} retail control reference cases')
