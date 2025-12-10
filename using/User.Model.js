const mongoose = require('mongoose');

// Схема для calling_plans
const callingPlanSchema = new mongoose.Schema({
  type: {
    type: Number,
    required: true
  },
  name: {
    type: String,
    required: true
  },
  billing_subscription_id: {
    type: String,
    default: ""
  }
});

// Схема для site
const siteSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true
  },
  name: {
    type: String,
    required: true
  }
});

// Схема для claimedOrdersBuffer
const claimedOrderSchema = new mongoose.Schema({
  form_id: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  claimedAt: {
    type: Date,
    required: true
  }
});

// Схема для claim_log
const claimLogSchema = new mongoose.Schema({
  form_id: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  client_id: {
    type: Number,
    required: true
  },
  form_date: {
    type: Date,
    required: true
  },
  claim_date: {
    type: Date,
    required: true
  },
  is_night_claim: {
    type: Boolean,
    required: true
  },
  lead_id: {
    type: String,
    required: false
  },
  status: {
    type: String,
    required: false
  }
});

// Основная схема пользователя
const userSchema = new mongoose.Schema({
  extension_number: {
    type: Number,
    required: true
  },
  calling_plans: [callingPlanSchema],
  email: {
    type: String,
    required: true
  },
  extension_id: {
    type: String,
    required: true
  },
  id: {
    type: String,
    required: true,
    unique: true
  },
  name: {
    type: String,
    required: true
  },
  phone_numbers: {
    type: [String],
    default: []
  },
  phone_user_id: {
    type: String,
    required: true
  },
  site: siteSchema,
  status: {
    type: String,
    required: true,
    enum: ['activate', 'deactivate', 'pending']
  },
  at: {
    type: String,
    required: true
  },
  lead: {
    type: Boolean,
    default: false
  },
  manager_id: {
    type: String,
    required: true
  },
  nik: {
    type: String,
    required: true
  },
  sms_notif: {
    type: Boolean,
    default: true
  },
  team: {
    type: String,
    required: true
  },
  working: {
    type: Boolean,
    default: true
  },
  chat_id: {
    type: Number,
    required: true
  },
  claimedOrdersBuffer: [claimedOrderSchema],
  notOwnOrdersCount: {
    type: Number,
    default: 0
  },
  notOwnOrdersHistory: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  },
  // Новое поле claim_log
  claim_log: {
    type: Map,
    of: [claimLogSchema],
    default: new Map()
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Индексы для оптимизации поиска
userSchema.index({ email: 1 });
userSchema.index({ extension_number: 1 });
userSchema.index({ manager_id: 1 });
userSchema.index({ team: 1 });
userSchema.index({ status: 1 });

module.exports = mongoose.model('Users', userSchema);