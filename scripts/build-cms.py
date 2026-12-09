from pathlib import Path
import json,base64,mimetypes,re
root=Path(__file__).resolve().parent.parent
assets={str(f.relative_to(root/'public')):{'data':base64.b64encode(f.read_bytes()).decode(),'type':mimetypes.guess_type(f.name)[0] or 'application/octet-stream'} for f in (root/'public').rglob('*') if f.is_file()}
action_plan=re.search(r'(<section\b(?=[^>]*\bid="plano-em-acao")[^>]*>[\s\S]*?</section>)',(root/'public/index.html').read_text(encoding='utf-8')).group(1)
code='const CLIENT_LOGOS='+json.dumps((root/'worker/clients.html').read_text(encoding='utf-8'),ensure_ascii=False)+';\n'+(root/'worker/analytics.js').read_text(encoding='utf-8')+'\nconst ACTION_PLAN='+json.dumps(action_plan,ensure_ascii=False)+';\nconst DOCUMENT_KNOWLEDGE='+json.dumps(json.loads((root/'worker/knowledge-documents.json').read_text(encoding='utf-8')),ensure_ascii=False,separators=(',',':'))+';\nconst COVERAGE_MAP='+json.dumps((root/'worker/coverage.html').read_text(encoding='utf-8'),ensure_ascii=False)+';\nconst ASSETS='+json.dumps(assets,separators=(',',':'))+';\nfunction assetBytes(key){return Uint8Array.from(atob(ASSETS[key].data),c=>c.charCodeAt(0))}\n'+(root/'worker/index.js').read_text(encoding='utf-8')
(root/'dist/server').mkdir(parents=True,exist_ok=True)
(root/'dist/server/index.js').write_text(code,encoding='utf-8')
print('Worker e arquivos do painel gerados.')
