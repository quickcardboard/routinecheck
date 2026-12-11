package com.quickcardboard.routinecheck;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LabelReaderPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
