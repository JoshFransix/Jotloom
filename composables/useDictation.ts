/** Speech to text, in the browsers that have it. */
export const useDictation = (onText: (text: string) => void) => {
  const { SpeechRecognition, webkitSpeechRecognition } = window as any;
  const Recognition = SpeechRecognition || webkitSpeechRecognition;
  const isRecording = ref(false);
  let recognition: any = null;

  const stop = () => recognition?.stop();

  function start() {
    recognition = new Recognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onstart = () => (isRecording.value = true);
    recognition.onend = () => (isRecording.value = false);
    recognition.onresult = ({ results }: any) =>
      onText(
        Array.from(results, (result: any) => result[0].transcript).join(""),
      );
    recognition.start();
  }

  onBeforeUnmount(stop);

  return {
    isSupported: !!Recognition,
    isRecording,
    stop,
    toggle: () => (isRecording.value ? stop() : start()),
  };
};
