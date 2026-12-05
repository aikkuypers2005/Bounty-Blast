// One call for Audio.pde. Processing's .pde preprocessor rejects a method named "open"
// (a reserved keyword for Java modules), so this call lives in a plain Java file.

import javax.sound.sampled.AudioFormat;
import javax.sound.sampled.LineUnavailableException;
import javax.sound.sampled.SourceDataLine;

public class LineOpener {
  public static void openLine(SourceDataLine line, AudioFormat format, int bufferBytes) throws LineUnavailableException {
    line.open(format, bufferBytes);
  }
}
