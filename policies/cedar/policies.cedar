// ---------- PERMIT ----------

@id("allow-neighbour-nudge")
permit (principal, action == Action::"notify_contact", resource)
when {
  resource.role == "neighbour" &&
  context.cold_wave_active &&
  context.missed_checkins >= 1
};

@id("allow-coordinator-escalation")
permit (principal, action == Action::"notify_contact", resource)
when {
  resource.role == "coordinator" &&
  context.missed_checkins >= 1
};

@id("allow-emergency-after-approval")
permit (principal, action == Action::"call_emergency", resource)
when {
  resource.role == "emergency" &&
  context.coordinator_approved
};

// ---------- FORBID (these win over any permit) ----------

@id("forbid-no-consent")
forbid (principal, action, resource)
unless { resource.consented };

@id("forbid-quiet-hours")
forbid (principal, action == Action::"notify_contact", resource)
when { context.quiet_hours && resource.role != "coordinator" };

@id("forbid-emergency-without-approval")
forbid (principal, action == Action::"call_emergency", resource)
unless { context.coordinator_approved };
