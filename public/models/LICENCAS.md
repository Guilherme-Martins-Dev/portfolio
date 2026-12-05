# Modelos 3D

Todos vêm do [Poly Haven](https://polyhaven.com/license), sob licença CC0.

| Arquivo | Modelo de origem | Licença |
|---|---|---|
| `desk.glb` | metal_office_desk: https://polyhaven.com/a/metal_office_desk | CC0 |
| `lamp.glb` | desk_lamp_arm_01: https://polyhaven.com/a/desk_lamp_arm_01 | CC0 |
| `plant.glb` | potted_plant_04: https://polyhaven.com/a/potted_plant_04 | CC0 |

Cada arquivo partiu do glTF de 1k e foi comprimido uma vez com:

```bash
pnpm dlx @gltf-transform/cli optimize <modelo>.gltf <arquivo>.glb --texture-compress webp --texture-size 512 --compress meshopt
```
