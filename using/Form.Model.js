const mongoose = require('mongoose');

const formSchema = new mongoose.Schema({
  team_: String,
  cpmn_name: String,
  client_name: String,
  chat_team: String,
  client_id: {
    type: mongoose.Schema.Types.Mixed,
    required: false
  },
  telephone: String,
  channel_message_id: Number,
  date: String, // В БД даты хранятся как строки!
  ip_location: [String],
  text: String,
  type_: String,
  messages: {},
  chat_message_id: Number,
  message_thread_id: Number,
  order_message_id: Number,
  manager__id: mongoose.Schema.Types.ObjectId,
  manager_at: String,
  manager_id: String,
  team: String,
  user_list: {
    type: [[String]],
    default: []
  }
}, {
  timestamps: true,
  collection: 'filled_forms'
});

module.exports = mongoose.model('filled_forms', formSchema);

