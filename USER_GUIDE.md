# Manual do Usuário - Thug Tasks

O **Thug Tasks** é um gerenciador pessoal de tarefas, para uma pessoa só, com login com senha. Ele precisa de internet para entrar e sincronizar as tarefas.

## 📱 Instalação (App)

O Thug Tasks pode ser instalado como aplicativo no computador ou no celular (PWA).

1. **Acesse o site** pelo Chrome ou Edge.
2. Olhe para a barra de endereços:
   - **Desktop**: clique no ícone de instalação (monitor com seta para baixo) no lado direito da barra.
   - **Mobile (Android/iOS)**: toque em "Compartilhar" ou no menu "três pontos" e selecione "Adicionar à Tela Inicial".
3. Pronto: o app abre sem a barra do navegador. Mesmo instalado, ele precisa de internet para entrar e sincronizar.

## 🎯 Gerenciando Tarefas

### Criar nova tarefa
1. Clique no botão flutuante **"+"** no canto inferior direito ou em "Nova Missão" no menu lateral.
2. Preencha os dados:
   - **Título**: o que precisa ser feito (seja direto).
   - **Descrição**: detalhes extras (opcional).
   - **Prazo**: data limite. O sistema calcula a prioridade automaticamente a partir dela.
3. Se for crucial, marque a opção **"Fixar no Topo"**.

### Entendendo as prioridades
O sistema define a urgência automaticamente pela data de vencimento:
- 🔴 **Alta (Crítica)**: vence em até 3 dias ou já venceu.
- 🟡 **Média**: vence em 4 a 7 dias.
- 🔵 **Baixa**: vence em mais de 7 dias.

### Concluir uma tarefa
1. Clique no círculo de "check" no card da tarefa.
2. Uma janela se abrirá para confirmar.
3. **Nota de Conclusão**: escreva um breve relato de como foi resolvido.
4. **Criar Seguimento**: marque essa opção se a tarefa gerou uma nova pendência. Isso abre um novo formulário de criação já preenchido com referência à tarefa original.

## 🗄️ Histórico e manutenção

### Visualização
- Alterne entre **"Missões Pendentes"** e **"Histórico"** no menu lateral.
- O Histórico é organizado cronologicamente (Ano > Mês).

### Limpeza automática
Tarefas concluídas há **mais de 6 meses** são removidas definitivamente do banco de dados. É uma remoção definitiva: depois dela, a tarefa não volta pelo app.

## 🔔 Notificações

O app pode solicitar permissão para enviar notificações, mas o lembrete só aparece **com o app aberto**: a verificação roda a cada **5 minutos** enquanto ele estiver aberto. Com o app fechado, nenhum aviso é enviado.
