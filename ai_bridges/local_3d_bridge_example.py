"""
OASIS Local — 本机 3D 模型生成服务桥接模板 (RTX 5060 Ti 16GB 推荐)
-------------------------------------------------------------------
在 OASIS 游戏中，打开右上角「AI 引擎」面板，将「3D 生成后端」切换为
「本地 3D GLB 接口」并指向 http://127.0.0.1:8001/generate-3d 即可自动调用本服务！

安装依赖示例:
    pip install fastapi uvicorn trimesh

运行方式:
    uvicorn ai_bridges.local_3d_bridge_example:app --host 127.0.0.1 --port 8001

说明:
    下方 generate_glb_from_prompt() 默认提供一个 trimesh 几何示例，
    你可以直接把里面替换为你本机的 TripoSR / Hunyuan3D-2 / Shap-E / InstantMesh 推理代码，
    只要返回标准二进制 .glb 字节流，OASIS 世界就会自动持久化并通过 WebSocket 同步给所有玩家！
"""

from fastapi import FastAPI, Response
from pydantic import BaseModel
import hashlib
import trimesh
import numpy as np

app = FastAPI(title="OASIS Local 3D GLB Bridge")


class GenerateRequest(BaseModel):
    prompt: str


@app.get("/health")
def health():
    return {"ok": True, "engine": "OASIS Local 3D Bridge Template"}


def generate_glb_from_prompt(prompt: str) -> bytes:
    """
    TODO: 在此接入你本机部署的真实 3D 模型推理管线 (例如 Hunyuan3D-2 / TripoSR / Shap-E):
        mesh = hunyuan_pipeline(prompt)
        return mesh.export(file_type="glb")

    当前默认演示: 使用 trimesh 按提示词哈希生成带颜色的真实 GLB 网格，便于验证端到端 GLB 加载链路。
    """
    seed = int(hashlib.md5(prompt.encode("utf-8")).hexdigest()[:8], 16)
    rng = np.random.default_rng(seed)

    base = trimesh.creation.icosahedron(subdivisions=2)
    base.apply_scale([1.1, 1.4, 1.1])
    base.apply_translation([0, 1.5, 0])

    ring = trimesh.creation.torus(major_radius=1.8, minor_radius=0.14)
    ring.apply_translation([0, 1.5, 0])

    color = [int(rng.integers(80, 255)), int(rng.integers(120, 255)), int(rng.integers(180, 255)), 255]
    base.visual.vertex_colors = color
    ring.visual.vertex_colors = [255, 220, 90, 255]

    scene = trimesh.Scene([base, ring])
    return scene.export(file_type="glb")


@app.post("/generate-3d")
def generate_3d(req: GenerateRequest):
    glb_bytes = generate_glb_from_prompt(req.prompt)
    return Response(content=glb_bytes, media_type="model/gltf-binary")
