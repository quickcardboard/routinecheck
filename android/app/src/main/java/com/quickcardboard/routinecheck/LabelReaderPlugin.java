package com.quickcardboard.routinecheck;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Rect;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.japanese.JapaneseTextRecognizerOptions;
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import java.util.HashMap;
import java.util.Map;

/**
 * Reads label text with the phone's on-device text recognizer (ML Kit,
 * bundled models). Nothing leaves the phone.
 */
@CapacitorPlugin(name = "LabelReader")
public class LabelReaderPlugin extends Plugin {
    private final Map<String, TextRecognizer> recognizers = new HashMap<>();

    private synchronized TextRecognizer recognizer(String script) {
        TextRecognizer r = recognizers.get(script);
        if (r == null) {
            switch (script) {
                case "korean":
                    r = TextRecognition.getClient(new KoreanTextRecognizerOptions.Builder().build());
                    break;
                case "japanese":
                    r = TextRecognition.getClient(new JapaneseTextRecognizerOptions.Builder().build());
                    break;
                default:
                    r = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
            }
            recognizers.put(script, r);
        }
        return r;
    }

    @PluginMethod
    public void read(PluginCall call) {
        String data = call.getString("image");
        String script = call.getString("script", "latin");
        if (data == null) {
            call.reject("No photo");
            return;
        }
        Bitmap bitmap;
        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
        } catch (IllegalArgumentException e) {
            bitmap = null;
        }
        if (bitmap == null) {
            call.reject("Couldn't open the photo");
            return;
        }
        recognizer(script)
            .process(InputImage.fromBitmap(bitmap, 0))
            .addOnSuccessListener(text -> {
                JSObject ret = new JSObject();
                ret.put("text", text.getText());
                JSArray lines = new JSArray();
                for (Text.TextBlock block : text.getTextBlocks()) {
                    for (Text.Line line : block.getLines()) {
                        JSObject l = new JSObject();
                        l.put("text", line.getText());
                        l.put("confidence", line.getConfidence());
                        l.put("angle", line.getAngle());
                        Rect box = line.getBoundingBox();
                        if (box != null) {
                            l.put("x", box.left);
                            l.put("y", box.top);
                            l.put("w", box.width());
                            l.put("h", box.height());
                        }
                        lines.put(l);
                    }
                }
                ret.put("lines", lines);
                call.resolve(ret);
            })
            .addOnFailureListener(e -> call.reject(e.getMessage() != null ? e.getMessage() : "Couldn't read the photo"));
    }
}
