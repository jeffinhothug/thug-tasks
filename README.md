# Thug Tasks

Gerenciador pessoal de tarefas, feito para uma pessoa só, com login com senha.

## O que faz

- Criar tarefa com prazo.
- Prioridade automática pela proximidade do prazo.
- Fixar tarefa no topo.
- Concluir com nota e, se precisar, criar uma tarefa de seguimento.
- Ver o histórico de concluídas organizado por ano e mês.

## Limite importante

Precisa de internet para entrar e sincronizar. O lembrete só aparece com o app aberto: não há remetente de push ativo, então com o app fechado nenhum aviso é enviado.

## Rodar

Pré-requisito: Node.js.

```bash
npm install
npm run dev
```

## Build e deploy

```bash
npm run build
```

O build gera a pasta `dist`. O deploy é feito pelo Antigravity / Firebase Hosting publicando essa pasta `dist`.
