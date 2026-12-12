/** Browser synthesis is not a dictionary recording or a source of IPA. */
export function speakTerm(term: string, accent: "US" | "UK"): Promise<string> {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window)) {
      resolve("Thiết bị chưa hỗ trợ giọng đọc tổng hợp.");
      return;
    }
    const synth = window.speechSynthesis;
    const play = () => {
      const language = accent === "US" ? "en-US" : "en-GB";
      const voices = synth.getVoices();
      const matching = voices.filter(
        (item) =>
          item.lang.replace("_", "-").toLowerCase() === language.toLowerCase(),
      );
      const voice = matching.find((item) => item.localService) ?? matching[0];
      if (!voice) {
        resolve(`Chưa có giọng ${accent} trên thiết bị. Thử giọng còn lại.`);
        return;
      }
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(term);
      utterance.lang = language;
      utterance.voice = voice;
      utterance.rate = 0.9;
      utterance.onend = () => resolve("");
      utterance.onerror = () =>
        resolve("Chưa phát được giọng đọc. Hãy thử lại.");
      synth.speak(utterance);
    };
    if (synth.getVoices().length) play();
    else {
      let settled = false;
      const ready = () => {
        if (settled) return;
        settled = true;
        synth.removeEventListener("voiceschanged", ready);
        play();
      };
      synth.addEventListener("voiceschanged", ready, { once: true });
      window.setTimeout(ready, 700);
    }
  });
}
