import User from "../models/user.model.js";
import Interview from "../models/interview.model.js";
import CreditTransaction from "../models/credit-transaction.model.js";

export const chargeInterviewAttempt = async (interview) => {
  const claimed = await Interview.findOneAndUpdate(
    { _id: interview._id, userId: interview.userId, creditCharged: false },
    { $set: { creditCharged: true } },
    { new: true },
  );
  if (!claimed) {
    const existing = await CreditTransaction.findOne({ interviewAttemptId: interview._id });
    if (existing) return { charged: false, transaction: existing };
    const currentAttempt = await Interview.findById(interview._id).select("creditCharged");
    return currentAttempt?.creditCharged ? { charged: false, pending: true } : { charged: false, insufficient: true };
  }

  const user = await User.findOneAndUpdate(
    { _id: interview.userId, credits: { $gte: 50 } },
    { $inc: { credits: -50 } },
    { new: true },
  );
  if (!user) {
    await Interview.updateOne({ _id: interview._id }, { $set: { creditCharged: false } });
    return { charged: false, insufficient: true };
  }
  const previousBalance = user.credits + 50;
  try {
    const transaction = await CreditTransaction.create({
      userId: user._id,
      transactionId: `interview-${interview._id}`,
      interviewAttemptId: interview._id,
      creditsDeducted: 50,
      previousBalance,
      newBalance: user.credits,
      description: `${interview.mode} interview attempt: ${interview.role}`,
    });
    return { charged: true, transaction, creditsLeft: user.credits };
  } catch (error) {
    await User.updateOne({ _id: user._id }, { $inc: { credits: 50 } });
    await Interview.updateOne({ _id: interview._id }, { $set: { creditCharged: false } });
    if (error.code === 11000) return { charged: false, transaction: await CreditTransaction.findOne({ interviewAttemptId: interview._id }) };
    throw error;
  }
};
