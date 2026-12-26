const { currentPrefix } = require('../../prefix');

module.exports = {
    name: 'info',
    execute(message, args) {
      message.reply({
        content: `# zekbot420 is a free and open-source alternative to your favorite Discord bots, developed by zekkie.\nIf you want a list of all commands, type **${currentPrefix()}help**.\nIf you want to contribute, or take a look at the source code, [check out the repository](https://github.com/swagdotsh/zekbot420)!\n-# Licensed under the MIT License. Copyright (c) 2023-2026 zekkie/swagrelated.com. All rights reserved.\n-# In the event you think zekbot420 isn't working like usual, check out the [status page](https://zekbot420.statuspage.io/).`,
      });
    }
  };
  