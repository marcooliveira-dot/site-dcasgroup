# DCAS Group — site institucional

Site estático em HTML, CSS e JavaScript, sem instalação de dependências.

## Rodar no computador

```sh
git clone https://github.com/marcooliveira-dot/site-dcasgroup.git
cd site-dcasgroup
python3 -m http.server 8000
```

Abra http://localhost:8000.

## Arquivos

- `index.html`: conteúdo e estrutura.
- `style.css`: visual e adaptação para celular.
- `app.js`: menu, categorias e formulário.
- `assets/`: imagens.

## Colaborar

Crie uma branch, edite os arquivos e abra um pull request para `main`.

```sh
git checkout -b minha-alteracao
git add .
git commit -m "Descreve a alteração"
git push -u origin minha-alteracao
```

O formulário abre o aplicativo de e-mail do visitante; não há backend de envio. Algumas páginas, como talentos e portal do cliente, apontam para o site original.

## Publicação

Publique a raiz do repositório em um serviço de hospedagem estática. Este repositório não possui publicação automática para a prévia do ChatGPT Sites nem para dcasgroup.com.
