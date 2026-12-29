#!/bin/bash
# repo sha 파일 경로 [저장 이름]
get() { repo=$1; file=$2; out=models/$3/$(basename $file); mkdir -p models/$3; sha=$(curl -s https://huggingface.co/api/models/$repo | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).sha))'); echo "$repo@$sha $file" >> models/SOURCES.txt; curl -sL -o "$out" "https://huggingface.co/$repo/resolve/$sha/$file"; echo "done $3/$(basename $file) $(stat -c %s $out)"; }
get Xenova/multilingual-e5-small onnx/model_quantized.onnx e5s &
get Xenova/multilingual-e5-small tokenizer.json e5s &
get Xenova/multilingual-e5-small tokenizer_config.json e5s &
get Xenova/multilingual-e5-small config.json e5s &
get Xenova/paraphrase-multilingual-MiniLM-L12-v2 onnx/model_quantized.onnx minilm &
get Xenova/paraphrase-multilingual-MiniLM-L12-v2 tokenizer.json minilm &
get Xenova/paraphrase-multilingual-MiniLM-L12-v2 tokenizer_config.json minilm &
get Xenova/paraphrase-multilingual-MiniLM-L12-v2 config.json minilm &
get minishlab/potion-multilingual-128M model.safetensors potion &
get minishlab/potion-multilingual-128M tokenizer.json potion &
get minishlab/potion-multilingual-128M config.json potion &
get sentence-transformers/static-similarity-mrl-multilingual-v1 0_StaticEmbedding/model.safetensors staticmrl &
get sentence-transformers/static-similarity-mrl-multilingual-v1 0_StaticEmbedding/tokenizer.json staticmrl &
get Xenova/LaBSE onnx/model_quantized.onnx labse &
get Xenova/LaBSE tokenizer.json labse &
get Xenova/LaBSE tokenizer_config.json labse &
get Xenova/LaBSE config.json labse &
wait
